export type ComponentType = "D" | "E" | "F" | "G";

export type CourseStatus =
  | "approved"
  | "available"
  | "locked"
  | "equivalent"
  | "elective"
  | "phased_out"
  | "failed";

export type AttemptStatus = "aprobado" | "desaprobado";
export type SimulationMode = "regular" | "recovery";

export interface Course {
  code: string;
  name: string;
  credits: number;
  hoursTheory: number;
  hoursPractice: number;
  hoursLab: number;
  year: number;
  semester: number;
  component: ComponentType;
  prerequisites: string[];
  plan: "2017" | "2025";
  isElective?: boolean;
}

export interface Equivalency {
  plan2025Code: string;
  plan2017Codes: string[];
}

export interface Reprogramacion {
  courseCode: string;
  originalSemester: 1 | 2;
  offeredSemester: 1 | 2;
  enrollmentYear: number;
  minStudents?: number;
  reason?: string;
}

export interface EnrollmentTarget {
  year: number;
  semester: 1 | 2;
}

export interface CourseAttempt {
  code: string;
  status: AttemptStatus;
  enrollmentTarget: EnrollmentTarget;
}

export interface StudentProfile {
  entryYear: number;
  courseHistory: CourseAttempt[];
  simulatedCourses: string[];
  enrollmentTarget: EnrollmentTarget;
  simulationMode: SimulationMode;
  requestedReopenings: string[];
  lastUpdated?: string;
}

export interface CourseWithStatus extends Course {
  status: CourseStatus;
  missingPrerequisites?: string[];
  replacementCourse?: Course;
  simulated?: boolean;
  availableForEnrollment?: boolean;
  replacedBy?: string;
  isRetiredForPeriod?: boolean;
  requiresReopening?: boolean;
  requiresAdminAction?: boolean;
  isRescheduled?: boolean;
  rescheduledReason?: string;

  isInjectedEquivalent?: boolean;
  replacesEquiv2017Codes?: string[];
  replacesEquiv2017Names?: string[];

  attemptStatus?: AttemptStatus;
  needsRetake?: boolean;
  retakeEquivalent?: Course;
  noEquivalenceAvailable?: boolean;
}

export interface EnrollmentSummary {
  selectedCourses: CourseWithStatus[];
  totalCredits: number;
  totalCourses: number;
  isUnderMinimum: boolean;
  isOverMaximum: boolean;
  creditWarning: string | null;
  willUnlock: CourseWithStatus[];
}
