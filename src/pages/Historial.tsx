import { useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useStudentStore } from "../hooks/useStudentStore";
import { useCurriculumEngine } from "../hooks/useCurriculumEngine";
import { AttemptStatus, CourseAttempt, CourseWithStatus, EnrollmentTarget } from "../types";

const currentYear = new Date().getFullYear();

const STATUS_LABELS: Record<AttemptStatus, string> = {
  aprobado: "Aprobado",
  desaprobado: "Desaprobado",
};

function semesterLabel(semester: EnrollmentTarget["semester"]): string {
  return semester === 1 ? "Semestre A" : "Semestre B";
}

function getAttemptKey(attempt: CourseAttempt, index: number): string {
  return `${attempt.enrollmentTarget.year}-${attempt.enrollmentTarget.semester}-${attempt.code}-${index}`;
}

export function Historial() {
  const engine = useCurriculumEngine();
  const { profile, saveProfile } = useStudentStore();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [targetYear, setTargetYear] = useState(currentYear);
  const [targetSemester, setTargetSemester] = useState<EnrollmentTarget["semester"]>(1);
  const [search, setSearch] = useState("");
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttemptStatus>>({});
  const [editingTarget, setEditingTarget] = useState<EnrollmentTarget | null>(null);

  const courseCatalog = useMemo(() => {
    if (!engine) return [];
    const catalog = new Map<string, CourseWithStatus>();
    for (const course of [...engine.fullCourses2017, ...engine.fullCourses2025]) {
      catalog.set(course.code, course);
    }
    // Prefer the unified engine metadata where equivalencies are injected.
    for (const course of engine.courses) {
      catalog.set(course.code, course);
    }
    return [...catalog.values()].sort(
      (a, b) => a.year - b.year || a.semester - b.semester || a.name.localeCompare(b.name),
    );
  }, [engine]);

  const filteredCourses = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return courseCatalog;
    return courseCatalog.filter(
      (course) =>
        course.name.toLocaleLowerCase().includes(query) ||
        course.code.toLocaleLowerCase().includes(query),
    );
  }, [courseCatalog, search]);

  const semesterGroups = useMemo(() => {
    if (!profile) return [];
    const groups = new Map<string, { target: EnrollmentTarget; attempts: CourseAttempt[] }>();
    for (const attempt of profile.courseHistory) {
      const { year, semester } = attempt.enrollmentTarget;
      const key = `${year}-${semester}`;
      const group = groups.get(key) ?? {
        target: attempt.enrollmentTarget,
        attempts: [],
      };
      group.attempts.push(attempt);
      groups.set(key, group);
    }
    return [...groups.values()]
      .map((group) => ({
        ...group,
        attempts: [...group.attempts].sort((a, b) => a.code.localeCompare(b.code)),
      }))
      .sort(
        (a, b) =>
          b.target.year - a.target.year || b.target.semester - a.target.semester,
      );
  }, [profile]);

  if (!profile || !engine) return null;

  const yearOptions = Array.from(
    { length: Math.max(1, currentYear - profile.entryYear + 1) },
    (_, index) => currentYear - index,
  );

  const openForm = () => {
    setTargetYear(Math.max(profile.entryYear, currentYear - 1));
    setTargetSemester(1);
    setSearch("");
    setDraftStatuses({});
    setEditingTarget(null);
    setIsFormOpen(true);
  };

  const editSemester = (target: EnrollmentTarget, attempts: CourseAttempt[]) => {
    setTargetYear(target.year);
    setTargetSemester(target.semester);
    setSearch("");
    setDraftStatuses(
      Object.fromEntries(attempts.map(({ code, status }) => [code, status])),
    );
    setEditingTarget(target);
    setIsFormOpen(true);
  };

  const deleteSemester = (target: EnrollmentTarget) => {
    if (!window.confirm(`¿Eliminar el historial de ${target.year} - ${semesterLabel(target.semester)}?`)) return;
    saveProfile({
      ...profile,
      courseHistory: profile.courseHistory.filter(
        (attempt) =>
          !(
            attempt.enrollmentTarget.year === target.year &&
            attempt.enrollmentTarget.semester === target.semester
          ),
      ),
    });
  };

  const toggleCourse = (code: string) => {
    setDraftStatuses((current) => {
      if (code in current) {
        const next = { ...current };
        delete next[code];
        return next;
      }
      return { ...current, [code]: "aprobado" };
    });
  };

  const updateStatus = (code: string, status: AttemptStatus) => {
    setDraftStatuses((current) => ({ ...current, [code]: status }));
  };

  const handleSaveSemester = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (Object.keys(draftStatuses).length === 0 && !editingTarget) return;

    const enrollmentTarget: EnrollmentTarget = {
      year: targetYear,
      semester: targetSemester,
    };
    const selectedCodes = new Set(Object.keys(draftStatuses));
    const attempts: CourseAttempt[] = Object.entries(draftStatuses).map(
      ([code, status]) => ({ code, status, enrollmentTarget }),
    );

    // Editing replaces the original period; adding only replaces duplicate courses in the target period.
    const courseHistory = profile.courseHistory.filter((attempt) => {
      const inTarget =
        attempt.enrollmentTarget.year === enrollmentTarget.year &&
        attempt.enrollmentTarget.semester === enrollmentTarget.semester;
      const inEdited =
        editingTarget !== null &&
        attempt.enrollmentTarget.year === editingTarget.year &&
        attempt.enrollmentTarget.semester === editingTarget.semester;
      return editingTarget
        ? !inEdited && !(inTarget && selectedCodes.has(attempt.code))
        : !(inTarget && selectedCodes.has(attempt.code));
    });

    saveProfile({ ...profile, courseHistory: [...courseHistory, ...attempts] });
    setIsFormOpen(false);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 md:p-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-primary">
            <Clock3 className="h-5 w-5" />
            <span className="text-sm font-semibold uppercase tracking-wide">Trayectoria académica</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Historial semestral</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Registra los cursos que aprobaste o desaprobaste en cada periodo. El historial se refleja automáticamente en tu malla y simulador.
          </p>
        </div>
        <button
          type="button"
          onClick={openForm}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Añadir Semestre Pasado
        </button>
      </header>

      <section className="space-y-4" aria-label="Semestres registrados">
        {semesterGroups.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border bg-card/50 px-5 py-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-9 w-9 text-muted-foreground/60" />
            <h2 className="font-semibold">Aún no tienes semestres registrados</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Añade un periodo para guardar aprobaciones y desaprobaciones con su fecha correspondiente.
            </p>
            <button
              type="button"
              onClick={openForm}
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              <Plus className="h-4 w-4" /> Añadir primer semestre
            </button>
          </div>
        ) : (
          semesterGroups.map(({ target, attempts }, index) => (
            <motion.details
              key={`${target.year}-${target.semester}`}
              open={index === 0}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.04, 0.2) }}
              className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{target.year} — {semesterLabel(target.semester)}</span>
                  <span className="text-sm text-muted-foreground">
                    {attempts.length} {attempts.length === 1 ? "curso registrado" : "cursos registrados"}
                  </span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="flex justify-end gap-2 border-t border-border px-3 py-2 sm:px-4">
                <button
                  type="button"
                  onClick={() => editSemester(target, attempts)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label={`Editar ${target.year} ${semesterLabel(target.semester)}`}
                >
                  <Pencil className="h-4 w-4" /> Editar
                </button>
                <button
                  type="button"
                  onClick={() => deleteSemester(target)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                  aria-label={`Eliminar ${target.year} ${semesterLabel(target.semester)}`}
                >
                  <Trash2 className="h-4 w-4" /> Eliminar
                </button>
              </div>
              <div className="space-y-2 border-t border-border p-3 sm:p-4">
                {attempts.map((attempt, attemptIndex) => {
                  const course = courseCatalog.find((item) => item.code === attempt.code);
                  const isApproved = attempt.status === "aprobado";
                  return (
                    <div
                      key={getAttemptKey(attempt, attemptIndex)}
                      className="flex items-center gap-3 rounded-xl border border-border/70 bg-background/70 p-3 sm:p-4"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          isApproved
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {isApproved ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{course?.name ?? `Curso ${attempt.code}`}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-mono">{attempt.code}</span>
                          {course && <> · Plan {course.plan} · {course.credits} cr</>}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isApproved
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {STATUS_LABELS[attempt.status]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.details>
          ))
        )}
      </section>

      <AnimatePresence>
        {isFormOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsFormOpen(false);
            }}
          >
            <motion.form
              onSubmit={handleSaveSemester}
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.98 }}
              transition={{ type: "spring", damping: 26, stiffness: 280 }}
              className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-border p-4 sm:p-5">
                <div>
                  <h2 className="text-xl font-bold">{editingTarget ? "Editar semestre del historial" : "Añadir semestre al historial"}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Elige el periodo y registra el resultado de cada curso.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Cerrar formulario"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
                <label className="space-y-1.5 text-sm font-medium">
                  Año académico
                  <select
                    value={targetYear}
                    onChange={(event) => setTargetYear(Number(event.target.value))}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Semestre
                  <select
                    value={targetSemester}
                    onChange={(event) => setTargetSemester(Number(event.target.value) as EnrollmentTarget["semester"])}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value={1}>Semestre A (1)</option>
                    <option value={2}>Semestre B (2)</option>
                  </select>
                </label>
              </div>

              <div className="px-4 pb-3 sm:px-5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar por nombre o código..."
                    className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
                <div className="space-y-2">
                  {filteredCourses.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                      No se encontraron cursos con esa búsqueda.
                    </p>
                  ) : (
                    filteredCourses.map((course) => {
                      const status = draftStatuses[course.code];
                      const isSelected = status !== undefined;
                      return (
                        <div
                          key={course.code}
                          className={`flex flex-col gap-3 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center ${
                            isSelected ? "border-primary/50 bg-primary/5" : "border-border bg-background/60"
                          }`}
                        >
                          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleCourse(course.code)}
                              className="mt-1 h-4 w-4 shrink-0 accent-primary"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">{course.name}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                <span className="font-mono">{course.code}</span> · Plan {course.plan} · Año {course.year}, Sem. {course.semester === 1 ? "A" : "B"} · {course.credits} cr
                              </span>
                            </span>
                          </label>
                          {isSelected && (
                            <select
                              aria-label={`Resultado de ${course.name}`}
                              value={status}
                              onChange={(event) => updateStatus(course.code, event.target.value as AttemptStatus)}
                              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm sm:w-40"
                            >
                              <option value="aprobado">Aprobado</option>
                              <option value="desaprobado">Desaprobado</option>
                            </select>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-sm text-muted-foreground">
                  {Object.keys(draftStatuses).length} cursos seleccionados
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    className="flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted sm:flex-none"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={Object.keys(draftStatuses).length === 0 && !editingTarget}
                    className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  >
                    {editingTarget ? "Guardar cambios" : "Guardar periodo"}
                  </button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
