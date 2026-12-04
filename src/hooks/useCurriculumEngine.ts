import { useMemo } from "react";
import {
  CourseWithStatus,
  CourseStatus,
  Course,
  EnrollmentSummary,
} from "../types";
import { courses2017 } from "../data/courses2017";
import { courses2025 } from "../data/courses2025";
import { equivalencias } from "../data/equivalencias";
import { reprogramaciones } from "../data/reprogramaciones";
import { ACADEMIC_RULES } from "../config/academicRules";
import { useStudentStore } from "./useStudentStore";
import { approvedCodes, failedCodes } from "../lib/courseHistory";

const equiv2017to2025 = new Map<string, string>();
const equiv2025to2017 = new Map<string, string[]>();
const hasPlan2025Replacement = new Set<string>();

for (const e of equivalencias) {
  equiv2025to2017.set(e.plan2025Code, e.plan2017Codes);
  for (const c17 of e.plan2017Codes) {
    equiv2017to2025.set(c17, e.plan2025Code);
    hasPlan2025Replacement.add(c17);
  }
}

const courseMap2017 = new Map(courses2017.map((c) => [c.code, c]));
const courseMap2025 = new Map(courses2025.map((c) => [c.code, c]));
const EMPTY_SIMULATED_CODES = new Set<string>();

function computeIdealCreditsBySemester(courses: Course[]): number[] {
  const sums = new Array(10).fill(0);
  for (const c of courses) {
    const idx = (c.year - 1) * 2 + (c.semester - 1);
    if (idx >= 0 && idx < 10) sums[idx] += c.credits;
  }
  return sums;
}

const idealCreditsPerSemester2017 = computeIdealCreditsBySemester(courses2017);
const idealCreditsPerSemester2025 = computeIdealCreditsBySemester(courses2025);

function expandCodeEquivalents(code: string): string[] {
  const result = new Set([code]);
  const c25 = equiv2017to2025.get(code);
  if (c25) result.add(c25);
  const c17arr = equiv2025to2017.get(code);
  if (c17arr) c17arr.forEach((c) => result.add(c));
  return [...result];
}

function is2017CourseRetiredForYear(
  course: Course,
  enrollmentYear: number,
): boolean {
  if (course.plan !== "2017") return false;
  return ACADEMIC_RULES.plan2017RetirementFormula(course.year, enrollmentYear);
}

function getRescheduledSemester(
  courseCode: string,
  enrollmentYear: number,
): { offeredSemester: 1 | 2; reason: string } | null {
  const match = reprogramaciones.find(
    (r) => r.courseCode === courseCode && r.enrollmentYear === enrollmentYear,
  );
  if (!match) return null;
  return { offeredSemester: match.offeredSemester, reason: match.reason ?? "" };
}

export function is2025CourseNotYetActive(
  course: Course,
  enrollmentYear: number,
): boolean {
  if (course.plan !== "2025") return false;
  const currentCohortYear =
    enrollmentYear - ACADEMIC_RULES.firstCohortPlan2025 + 1;
  return course.year > currentCohortYear;
}

function getCoursePrerequisiteState(
  course: Course,
  effectiveApproved: Set<string>,
  simulatedApproved: Set<string> = EMPTY_SIMULATED_CODES,
) {
  const isEffectivelyApproved = effectiveApproved.has(course.code);
  const missingPrerequisites = course.prerequisites.filter(
    (prerequisite) =>
      !effectiveApproved.has(prerequisite) &&
      !simulatedApproved.has(prerequisite),
  );

  return {
    isEffectivelyApproved,
    missingPrerequisites,
    isLocked: missingPrerequisites.length > 0,
  };
}

function courseIsLocked(
  course: Course,
  effectiveApproved: Set<string>,
  simulatedApproved: Set<string> = EMPTY_SIMULATED_CODES,
): boolean {
  return getCoursePrerequisiteState(
    course,
    effectiveApproved,
    simulatedApproved,
  ).isLocked;
}

function computeCourseRoute(
  course: Course,
  effectiveApproved: Set<string>,
  strictlyFailed: Set<string>,
  isSimulated: boolean,
): CourseWithStatus {
  const { isEffectivelyApproved, isLocked, missingPrerequisites } =
    getCoursePrerequisiteState(course, effectiveApproved);
  const isFailed = strictlyFailed.has(course.code) && !isEffectivelyApproved;

  const replacedByCode = hasPlan2025Replacement.has(course.code)
    ? equiv2017to2025.get(course.code)
    : undefined;
  const retakeEquivalent = replacedByCode
    ? courseMap2025.get(replacedByCode)
    : undefined;

  let status: CourseStatus;
  if (isEffectivelyApproved) {
    status = "approved";
  } else if (isFailed) {
    status = "failed";
  } else if (isLocked) {
    status = "locked";
  } else if (course.isElective) {
    status = "elective";
  } else {
    status = "available";
  }

  return {
    ...course,
    status,
    missingPrerequisites,
    replacementCourse: retakeEquivalent,
    replacedBy: replacedByCode,
    simulated: isSimulated,
    attemptStatus: isEffectivelyApproved
      ? "aprobado"
      : isFailed
        ? "desaprobado"
        : undefined,
    needsRetake: isFailed,
    retakeEquivalent,
    noEquivalenceAvailable: isFailed && !retakeEquivalent,
  };
}

export function useCurriculumEngine() {
  const { profile } = useStudentStore();

  return useMemo(() => {
    if (!profile) return null;

    const { entryYear, enrollmentTarget, simulationMode } = profile;
    const enrollYear = enrollmentTarget.year;
    const enrollSem = enrollmentTarget.semester;
    const isRecoveryMode = simulationMode === "recovery";

    const ownPlan =
      entryYear < ACADEMIC_RULES.firstCohortPlan2025 ? "2017" : "2025";

    const studentCareerYear = Math.max(
      1,
      Math.min(5, enrollYear - entryYear + 1),
    );

    const activePlan2017CareerYears =
      ACADEMIC_RULES.activePlan2017CareerYears(enrollYear);
    const retiredPlan2017CareerYears = [1, 2, 3, 4, 5].filter(
      (y) => !activePlan2017CareerYears.includes(y),
    );

    const strictlyApproved = approvedCodes(profile.courseHistory);
    const strictlyFailed = failedCodes(profile.courseHistory);

    const effectiveApproved = new Set<string>(strictlyApproved);
    for (const code of strictlyApproved) {
      const c25 = equiv2017to2025.get(code);
      if (c25) effectiveApproved.add(c25);
      const c17arr = equiv2025to2017.get(code);
      if (c17arr) c17arr.forEach((c) => effectiveApproved.add(c));
    }

    const simulatedSet = new Set(profile.simulatedCourses);
    const requestedReopenings = new Set(profile.requestedReopenings ?? []);

    const kept2017: (Course & { requiresAdminAction?: boolean })[] = [];
    for (const c of courses2017) {
      const isApproved = effectiveApproved.has(c.code);
      const isFailed = strictlyFailed.has(c.code);
      const isRetired = is2017CourseRetiredForYear(c, enrollYear);
      const requiresAdminAction =
        isRetired &&
        !isApproved &&
        !hasPlan2025Replacement.has(c.code);
      if (!isRetired || isApproved || isFailed || isRecoveryMode || requiresAdminAction) {
        if (requiresAdminAction) {
          kept2017.push({ ...c, requiresAdminAction });
          continue;
        }
        kept2017.push(c);
      }
    }

    const kept2025: Course[] = [];
    for (const c of courses2025) {
      const notYetActive = is2025CourseNotYetActive(c, enrollYear);
      if (!notYetActive) kept2025.push(c);
    }

    const resolvedCourses: Course[] =
      ownPlan === "2017"
        ? [
            ...kept2017,
            ...kept2025.filter((c) => {
              const covers = equiv2025to2017.get(c.code);
              return covers?.some((c17) => !effectiveApproved.has(c17)) ?? false;
            }),
          ]
        : kept2025;

    const coursesWithStatus: CourseWithStatus[] = resolvedCourses.map(
      (course) => {
        const isSimulated = simulatedSet.has(course.code);
        const result = computeCourseRoute(
          course,
          effectiveApproved,
          strictlyFailed,
          isSimulated,
        );

        const replacesEquiv2017Codes = equiv2025to2017.get(course.code);
        const replacesEquiv2017Names = replacesEquiv2017Codes?.map(
          (c) => courseMap2017.get(c)?.name ?? c,
        );

        return {
          ...result,
          isInjectedEquivalent:
            !!replacesEquiv2017Codes && course.plan === "2025",
          replacesEquiv2017Codes,
          replacesEquiv2017Names,
        };
      },
    );

    const coursesWithEnrollment: CourseWithStatus[] = coursesWithStatus
      .map((course) => {
        const isRetiredForPeriod =
          course.plan === "2017" &&
          is2017CourseRetiredForYear(course, enrollYear) &&
          !effectiveApproved.has(course.code);
        const replacementCode = equiv2017to2025.get(course.code);
        const replacement = replacementCode
          ? courseMap2025.get(replacementCode)
          : undefined;
        const requiresReopening =
          isRetiredForPeriod &&
          strictlyFailed.has(course.code) &&
          (!replacement || is2025CourseNotYetActive(replacement, enrollYear));
        const reopeningRequested = requestedReopenings.has(course.code);
        const reschedule = getRescheduledSemester(course.code, enrollYear);
        const isRescheduled =
          reschedule !== null && reschedule.offeredSemester === enrollSem;
        const courseWithPeriod = {
          ...course,
          isRetiredForPeriod,
          requiresReopening,
          isRescheduled,
          rescheduledReason: isRescheduled ? reschedule?.reason : undefined,
        };

        if (course.status === "approved") {
          return { ...courseWithPeriod, availableForEnrollment: false };
        }
        if (course.requiresAdminAction && !isRecoveryMode) {
          return { ...courseWithPeriod, availableForEnrollment: true };
        }
        if (courseIsLocked(course, effectiveApproved)) {
          return { ...courseWithPeriod, availableForEnrollment: false };
        }
        if (course.needsRetake && course.retakeEquivalent && !requiresReopening) {
          return { ...courseWithPeriod, availableForEnrollment: false };
        }

        if (isRecoveryMode) {
          const isRecoveryCandidate =
            strictlyFailed.has(course.code) ||
            isRetiredForPeriod ||
            (course.replacesEquiv2017Codes?.some((code) =>
              strictlyFailed.has(code),
            ) ??
              false);

          return {
            ...courseWithPeriod,
            availableForEnrollment:
              isRecoveryCandidate && course.hoursLab <= 0,
          };
        }

        if (requiresReopening) {
          return {
            ...courseWithPeriod,
            availableForEnrollment: isRescheduled,
          };
        }

        if (isRetiredForPeriod && !isRescheduled && !reopeningRequested) {
          return { ...courseWithPeriod, availableForEnrollment: false };
        }

        return { ...courseWithPeriod, availableForEnrollment: true };
      })
      .filter((course) => {
        if (!isRecoveryMode) return true;
        const isRecoveryCandidate =
          strictlyFailed.has(course.code) ||
          !!course.isRetiredForPeriod ||
          (course.replacesEquiv2017Codes?.some((code) =>
            strictlyFailed.has(code),
          ) ??
            false);
        return course.status !== "approved" && isRecoveryCandidate;
      });

    const ownFullCourses = ownPlan === "2017" ? courses2017 : courses2025;
    const progressCourses: CourseWithStatus[] = ownFullCourses.map((c) => {
      const isSimulated = simulatedSet.has(c.code);
      return computeCourseRoute(
        c,
        effectiveApproved,
        strictlyFailed,
        isSimulated,
      );
    });

    let totalCredits = 0;
    let approvedCredits = 0;
    let approvedCount = 0;
    const totalCount = progressCourses.length;

    for (const c of progressCourses) {
      totalCredits += c.credits;
      if (strictlyApproved.has(c.code)) {
        approvedCredits += c.credits;
        approvedCount++;
      }
    }

    const progressPercentage =
      totalCredits > 0 ? (approvedCredits / totalCredits) * 100 : 0;

    const fullCourses2017: CourseWithStatus[] = courses2017.map((c) => {
      const isSimulated = simulatedSet.has(c.code);
      return computeCourseRoute(
        c,
        effectiveApproved,
        strictlyFailed,
        isSimulated,
      );
    });

    const fullCourses2025: CourseWithStatus[] = courses2025.map((c) => {
      const isSimulated = simulatedSet.has(c.code);
      return computeCourseRoute(
        c,
        effectiveApproved,
        strictlyFailed,
        isSimulated,
      );
    });

    const getDescendants = (
      code: string,
      visited = new Set<string>(),
    ): Set<string> => {
      if (visited.has(code)) return visited;
      visited.add(code);
      const equivalents = expandCodeEquivalents(code);
      for (const c of progressCourses) {
        if (c.prerequisites.some((p) => equivalents.includes(p)))
          getDescendants(c.code, visited);
      }
      return visited;
    };

    const nonApproved = progressCourses.filter(
      (c) => !strictlyApproved.has(c.code),
    );
    let maxDownstream = 0;
    const downstreamCounts: Record<string, number> = {};

    for (const c of nonApproved) {
      const count = getDescendants(c.code).size - 1;
      downstreamCounts[c.code] = count;
      if (count > maxDownstream) maxDownstream = count;
    }

    const bottleneckCourses = nonApproved.filter(
      (c) => downstreamCounts[c.code] === maxDownstream && maxDownstream > 0,
    );

    const recommendedPath = [...nonApproved].sort((a, b) => {
      const retakeDiff = (b.needsRetake ? 1 : 0) - (a.needsRetake ? 1 : 0);
      if (retakeDiff !== 0) return retakeDiff;
      const downstreamDiff =
        (downstreamCounts[b.code] ?? 0) - (downstreamCounts[a.code] ?? 0);
      if (downstreamDiff !== 0) return downstreamDiff;
      return a.year - b.year || a.semester - b.semester;
    });

    const progressByYear = [1, 2, 3, 4, 5].map((yr) => {
      const yrCourses = progressCourses.filter((c) => c.year === yr);
      const approved = yrCourses.filter((c) => strictlyApproved.has(c.code));
      return {
        year: yr,
        total: yrCourses.length,
        approved: approved.length,
        percentage:
          yrCourses.length > 0 ? (approved.length / yrCourses.length) * 100 : 0,
      };
    });

    const progressBySemester = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => {
      const yr = Math.ceil(sem / 2);
      const s: 1 | 2 = sem % 2 === 0 ? 2 : 1;
      const semCourses = progressCourses.filter(
        (c) => c.year === yr && c.semester === s,
      );
      const approved = semCourses.filter((c) => strictlyApproved.has(c.code));
      return {
        semester: sem,
        name: `${yr}-${s === 1 ? "A" : "B"}`,
        total: semCourses.length,
        approved: approved.length,
        percentage:
          semCourses.length > 0
            ? (approved.length / semCourses.length) * 100
            : 0,
      };
    });

    const getLongestPath = (
      code: string,
      visiting = new Set<string>(),
    ): number => {
      if (visiting.has(code)) return 0;
      visiting.add(code);
      const children = progressCourses.filter(
        (c) => c.prerequisites.includes(code) && !strictlyApproved.has(c.code),
      );
      if (children.length === 0) return 1;
      return (
        1 + Math.max(...children.map((c) => getLongestPath(c.code, visiting)))
      );
    };

    const availableNow = progressCourses.filter(
      (c) =>
        !strictlyApproved.has(c.code) &&
        !courseIsLocked(c, effectiveApproved),
    );
    let longestPath = 0;
    for (const c of availableNow) {
      longestPath = Math.max(longestPath, getLongestPath(c.code));
    }

    const remainingCredits = totalCredits - approvedCredits;
    const estimatedSemestersRemaining = Math.max(
      Math.ceil(remainingCredits / ACADEMIC_RULES.maxCreditsPerSemester),
      longestPath,
    );

    const selectedCourseObjs = coursesWithStatus.filter((c) =>
      simulatedSet.has(c.code),
    );
    const simulatedCredits = selectedCourseObjs.reduce(
      (s, c) => s + c.credits,
      0,
    );

    const simulatedApproved = new Set<string>();
    for (const code of profile.simulatedCourses) {
      simulatedApproved.add(code);
      const c25 = equiv2017to2025.get(code);
      if (c25) simulatedApproved.add(c25);
      const c17arr = equiv2025to2017.get(code);
      if (c17arr) c17arr.forEach((c) => simulatedApproved.add(c));
    }

    const willUnlock = coursesWithEnrollment.filter(
      (c) =>
        c.status === "locked" &&
        !simulatedSet.has(c.code) &&
        !courseIsLocked(c, effectiveApproved, simulatedApproved),
    );

    const maxCredits = isRecoveryMode
      ? ACADEMIC_RULES.recoverySemester.maxCredits
      : ACADEMIC_RULES.maxCreditsPerSemester;
    const maxCourses = isRecoveryMode
      ? ACADEMIC_RULES.recoverySemester.maxCourses
      : Number.POSITIVE_INFINITY;
    const selectedUnavailable = selectedCourseObjs.some(
      (course) =>
        !coursesWithEnrollment.some(
          (availableCourse) =>
            availableCourse.code === course.code &&
            availableCourse.availableForEnrollment,
        ),
    );

    let creditWarning: string | null = null;
    if (simulatedCredits > maxCredits) {
      creditWarning = `Excedes el máximo de ${maxCredits} créditos${isRecoveryMode ? " para el Semestre C" : ""}.`;
    } else if (selectedCourseObjs.length > maxCourses) {
      creditWarning = `Excedes el máximo de ${maxCourses} cursos permitidos en el Semestre C.`;
    } else if (selectedUnavailable) {
      creditWarning = isRecoveryMode
        ? "En el Semestre C solo puedes simular cursos desaprobados o retirados, sin laboratorio y con prerrequisitos cumplidos."
        : "Hay cursos seleccionados que no están disponibles para matrícula.";
    } else if (
      !isRecoveryMode &&
      selectedCourseObjs.length > 0 &&
      simulatedCredits < ACADEMIC_RULES.minCreditsPerSemester
    ) {
      creditWarning = `Estás por debajo del mínimo de ${ACADEMIC_RULES.minCreditsPerSemester} créditos.`;
    }

    const enrollmentSummary: EnrollmentSummary = {
      selectedCourses: selectedCourseObjs,
      totalCredits: simulatedCredits,
      totalCourses: selectedCourseObjs.length,
      isUnderMinimum:
        !isRecoveryMode &&
        profile.simulatedCourses.length > 0 &&
        simulatedCredits < ACADEMIC_RULES.minCreditsPerSemester,
      isOverMaximum:
        simulatedCredits > maxCredits || selectedCourseObjs.length > maxCourses,
      creditWarning,
      willUnlock,
    };

    const unlockedBy = (courseCode: string): CourseWithStatus[] => {
      const equivalents = expandCodeEquivalents(courseCode);
      return progressCourses.filter((c) =>
        c.prerequisites.some((p) => equivalents.includes(p)),
      );
    };

    const idealCreditsPerSemesterArr =
      ownPlan === "2017"
        ? idealCreditsPerSemester2017
        : idealCreditsPerSemester2025;

    const idealCreditsBySemester = idealCreditsPerSemesterArr.map(
      (credits, i) => {
        const yr = Math.floor(i / 2) + 1;
        const s: 1 | 2 = i % 2 === 0 ? 1 : 2;
        return {
          semester: i + 1,
          name: `${yr}-${s === 1 ? "A" : "B"}`,
          credits,
        };
      },
    );

    const currentSemesterIndex = Math.max(
      1,
      Math.min(10, (studentCareerYear - 1) * 2 + enrollSem),
    );

    const idealCreditsCumulativeToDate = idealCreditsPerSemesterArr
      .slice(0, currentSemesterIndex)
      .reduce((sum, c) => sum + c, 0);

    const creditsAheadBehind = approvedCredits - idealCreditsCumulativeToDate;

    const recommendedCreditsThisSemester =
      idealCreditsPerSemesterArr[currentSemesterIndex - 1] ?? 0;

    return {
      activePlan: ownPlan,
      simulationMode,
      studentCareerYear,
      activePlan2017CareerYears,
      retiredPlan2017CareerYears,
      courses: coursesWithEnrollment,
      fullCourses2017,
      fullCourses2025,
      effectiveApproved,
      strictlyFailed,
      totalCredits,
      approvedCredits,
      totalCount,
      approvedCount,
      progressPercentage,
      progressByYear,
      progressBySemester,
      estimatedSemestersRemaining,
      idealCreditsBySemester,
      idealCreditsCumulativeToDate,
      creditsAheadBehind,
      recommendedCreditsThisSemester,
      unlockedBy,
      bottleneckCourses,
      recommendedPath,
      downstreamCounts,
      enrollmentTarget,
      enrollmentSummary,
    };
  }, [profile]);
}
