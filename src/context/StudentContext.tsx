import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import {
  StudentProfile,
  EnrollmentTarget,
  AttemptStatus,
  CourseAttempt,
  SimulationMode,
} from "../types";

const STORE_KEY = "student_profile_v4";
const LEGACY_V3_KEY = "student_profile_v3";
const LEGACY_V2_KEY = "student_profile_v2";
const LEGACY_V1_KEY = "student_profile";

const currentYear = new Date().getFullYear();

function getDefaultEnrollmentTarget(): EnrollmentTarget {
  const month = new Date().getMonth() + 1;
  return {
    year: currentYear,
    semester: month >= 3 && month <= 7 ? 1 : 2,
  };
}

function migrateLegacyProfile(legacy: any): StudentProfile {
  const target: EnrollmentTarget =
    legacy.enrollmentTarget ?? getDefaultEnrollmentTarget();
  const courseHistory: CourseAttempt[] = Array.isArray(legacy.courseHistory)
    ? legacy.courseHistory
    : (legacy.approvedCourses ?? []).map(
        (code: string): CourseAttempt => ({
          code,
          status: "aprobado",
          enrollmentTarget: target,
        }),
      );
  return {
    entryYear: legacy.entryYear,
    courseHistory,
    simulatedCourses: Array.isArray(legacy.simulatedCourses)
      ? legacy.simulatedCourses
      : [],
    enrollmentTarget: target,
    simulationMode: legacy.simulationMode === "recovery" ? "recovery" : "regular",
    lastUpdated: legacy.lastUpdated,
  };
}

interface StudentContextValue {
  profile: StudentProfile | null;
  isLoaded: boolean;
  updateEntryYear: (year: number) => void;
  toggleCourseApproved: (code: string) => void;
  toggleCourseSimulated: (code: string) => void;
  approveCourses: (codes: string[]) => void;
  unapproveCourses: (codes: string[]) => void;
  failCourses: (codes: string[]) => void;
  clearSimulated: () => void;
  resetProfile: () => void;
  approveSimulated: () => void;
  saveProfile: (profile: StudentProfile) => void;
  setEnrollmentTarget: (target: EnrollmentTarget) => void;
  setSimulationMode: (mode: SimulationMode) => void;
}

const StudentContext = createContext<StudentContextValue | null>(null);

export function StudentProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const storedV4 = localStorage.getItem(STORE_KEY);
      const storedV3 = localStorage.getItem(LEGACY_V3_KEY);
      const storedV2 = localStorage.getItem(LEGACY_V2_KEY);
      const storedV1 = localStorage.getItem(LEGACY_V1_KEY);
      const rawData = storedV4 ?? storedV3 ?? storedV2 ?? storedV1;

      if (rawData) {
        const migrated = migrateLegacyProfile(JSON.parse(rawData));
        localStorage.setItem(STORE_KEY, JSON.stringify(migrated));
        setProfile(migrated);
      }
    } catch (e) {
      console.error("Failed to load profile", e);
    }
    setIsLoaded(true);
  }, []);

  const saveProfile = useCallback((newProfile: StudentProfile) => {
    const toSave: StudentProfile = {
      ...newProfile,
      lastUpdated: new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(toSave));
    } catch (e) {
      console.error("Failed to save profile", e);
    }
    setProfile(toSave);
  }, []);

  const updateEntryYear = useCallback(
    (year: number) => {
      const base: StudentProfile = {
        entryYear: year,
        courseHistory: [],
        simulatedCourses: [],
        enrollmentTarget: getDefaultEnrollmentTarget(),
        simulationMode: "regular",
      };
      saveProfile(
        profile
          ? {
              ...profile,
              entryYear: year,
              courseHistory: [],
              simulatedCourses: [],
            }
          : base,
      );
    },
    [profile, saveProfile],
  );

  const recordAttempts = useCallback(
    (codes: string[], status: AttemptStatus) => {
      if (!profile) return;
      const attempts: CourseAttempt[] = codes.map((code) => ({
        code,
        status,
        enrollmentTarget: profile.enrollmentTarget,
      }));
      saveProfile({
        ...profile,
        courseHistory: [...profile.courseHistory, ...attempts],
      });
    },
    [profile, saveProfile],
  );

  const clearAttempts = useCallback(
    (codes: string[]) => {
      if (!profile) return;
      const codeSet = new Set(codes);
      saveProfile({
        ...profile,
        courseHistory: profile.courseHistory.filter(
          (a) => !codeSet.has(a.code),
        ),
      });
    },
    [profile, saveProfile],
  );

  const toggleCourseApproved = useCallback(
    (code: string) => {
      if (!profile) return;
      const latest = [...profile.courseHistory]
        .reverse()
        .find((a) => a.code === code);
      if (latest?.status === "aprobado") {
        clearAttempts([code]);
      } else {
        recordAttempts([code], "aprobado");
      }
    },
    [profile, recordAttempts, clearAttempts],
  );

  const toggleCourseSimulated = useCallback(
    (code: string) => {
      if (!profile) return;
      const isSimulated = profile.simulatedCourses.includes(code);
      const updated = isSimulated
        ? profile.simulatedCourses.filter((c) => c !== code)
        : [...profile.simulatedCourses, code];
      saveProfile({ ...profile, simulatedCourses: updated });
    },
    [profile, saveProfile],
  );

  const approveCourses = useCallback(
    (codes: string[]) => recordAttempts(codes, "aprobado"),
    [recordAttempts],
  );

  const unapproveCourses = useCallback(
    (codes: string[]) => clearAttempts(codes),
    [clearAttempts],
  );

  const failCourses = useCallback(
    (codes: string[]) => recordAttempts(codes, "desaprobado"),
    [recordAttempts],
  );

  const clearSimulated = useCallback(() => {
    if (!profile) return;
    saveProfile({ ...profile, simulatedCourses: [] });
  }, [profile, saveProfile]);

  const resetProfile = useCallback(() => {
    [STORE_KEY, LEGACY_V3_KEY, LEGACY_V2_KEY, LEGACY_V1_KEY].forEach((key) =>
      localStorage.removeItem(key),
    );
    setProfile(null);
  }, []);

  const approveSimulated = useCallback(() => {
    if (!profile) return;
    const attempts: CourseAttempt[] = profile.simulatedCourses.map((code) => ({
      code,
      status: "aprobado",
      enrollmentTarget: profile.enrollmentTarget,
    }));
    saveProfile({
      ...profile,
      courseHistory: [...profile.courseHistory, ...attempts],
      simulatedCourses: [],
    });
  }, [profile, saveProfile]);

  const setEnrollmentTarget = useCallback(
    (target: EnrollmentTarget) => {
      if (!profile) return;
      saveProfile({ ...profile, enrollmentTarget: target });
    },
    [profile, saveProfile],
  );

  const setSimulationMode = useCallback(
    (mode: SimulationMode) => {
      if (!profile) return;
      saveProfile({ ...profile, simulationMode: mode });
    },
    [profile, saveProfile],
  );

  return (
    <StudentContext.Provider
      value={{
        profile,
        isLoaded,
        updateEntryYear,
        toggleCourseApproved,
        toggleCourseSimulated,
        approveCourses,
        unapproveCourses,
        failCourses,
        clearSimulated,
        resetProfile,
        approveSimulated,
        saveProfile,
        setEnrollmentTarget,
        setSimulationMode,
      }}
    >
      {children}
    </StudentContext.Provider>
  );
}

export function useStudentContext(): StudentContextValue {
  const ctx = useContext(StudentContext);
  if (!ctx)
    throw new Error("useStudentContext must be used within StudentProvider");
  return ctx;
}
