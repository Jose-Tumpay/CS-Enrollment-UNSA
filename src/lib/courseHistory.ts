import { CourseAttempt, EnrollmentTarget } from "../types";

function targetKey(target: EnrollmentTarget): number {
  return target.year * 10 + target.semester;
}

export function latestAttempts(
  history: CourseAttempt[],
): Map<string, CourseAttempt> {
  const byCode = new Map<string, CourseAttempt>();
  for (const attempt of history) {
    const prev = byCode.get(attempt.code);
    if (
      !prev ||
      targetKey(attempt.enrollmentTarget) >= targetKey(prev.enrollmentTarget)
    ) {
      byCode.set(attempt.code, attempt);
    }
  }
  return byCode;
}

export function approvedCodes(history: CourseAttempt[]): Set<string> {
  const latest = latestAttempts(history);
  return new Set(
    [...latest.values()]
      .filter((a) => a.status === "aprobado")
      .map((a) => a.code),
  );
}

export function failedCodes(history: CourseAttempt[]): Set<string> {
  const latest = latestAttempts(history);
  return new Set(
    [...latest.values()]
      .filter((a) => a.status === "desaprobado")
      .map((a) => a.code),
  );
}

export function attemptCount(history: CourseAttempt[], code: string): number {
  return history.filter((a) => a.code === code).length;
}
