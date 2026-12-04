import { CourseWithStatus } from "../types";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";

interface CourseDetailPanelProps {
  course: CourseWithStatus | null;
  open: boolean;
  onClose: () => void;
  onToggleApprove: (code: string) => void;
  onMarkFailed: (code: string) => void;
  unlockedCourses: CourseWithStatus[];
  onCourseClick?: (code: string) => void;
}

const STATUS_LABELS: Record<string, string> = {
  approved: "Aprobado",
  failed: "Desaprobado",
  available: "Disponible",
  locked: "Bloqueado",
  equivalent: "Equivalente",
  elective: "Electivo",
  phased_out: "Descontinuado",
};

export function CourseDetailPanel({
  course,
  open,
  onClose,
  onToggleApprove,
  onMarkFailed,
  unlockedCourses,
  onCourseClick,
}: CourseDetailPanelProps) {
  if (!course) return null;

  const isApproved = course.status === "approved";
  const isPhasedOut = !!(course.isRetiredForPeriod && !isApproved);

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-w-4xl gap-0 overflow-hidden rounded-2xl border border-white/10 border-t-white/20 bg-zinc-900/90 p-0 text-zinc-100 shadow-2xl shadow-black/60 backdrop-blur-xl">
        <div className="border-b border-white/10 px-6 py-5 pr-14">
          <div className="mb-2 flex items-center gap-2 font-mono text-xs text-zinc-400">
            <span className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-2 py-1 font-semibold text-cyan-300">
              {course.code}
            </span>
            <span>Plan {course.plan}</span>
          </div>
          <DialogTitle className="font-display text-2xl font-semibold leading-tight text-zinc-100">
            {course.name}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Detalles, prerrequisitos y acciones para {course.name}.
          </DialogDescription>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              {course.credits} créditos
            </span>
            <span className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              <Clock className="h-3 w-3" />
              {course.hoursTheory}T {course.hoursPractice}P {course.hoursLab}L
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              Año {course.year} · Sem {course.semester === 1 ? "A" : "B"}
            </span>
            {course.isElective && (
              <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-xs text-cyan-200">
                Electivo
              </span>
            )}
          </div>
        </div>

        <div className="grid max-h-[min(72vh,680px)] grid-cols-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden">
          <section className="space-y-5 border-b border-white/10 p-5 md:max-h-[min(72vh,680px)] md:overflow-y-auto md:border-b-0 md:border-r">
            {isPhasedOut && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                <div className="flex items-start gap-3">
                  <Ban className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                  <div>
                    <h3 className="mb-1 font-semibold text-rose-200">Este curso ya no se oferta</h3>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      Pertenece al Sílabo 2017 y fue reemplazado con la implementación del Sílabo 2025. Revisa su equivalente oficial.
                    </p>
                    {course.replacementCourse && (
                      <button
                        onClick={() => onCourseClick?.(course.replacementCourse!.code)}
                        className="mt-3 flex w-full items-center justify-between rounded-lg border border-rose-500/25 bg-black/20 p-3 text-left transition hover:bg-rose-500/10"
                      >
                        <span>
                          <span className="block text-sm font-semibold">{course.replacementCourse.name}</span>
                          <span className="mt-1 block font-mono text-xs text-zinc-400">
                            {course.replacementCourse.code} · {course.replacementCourse.credits} cr
                          </span>
                        </span>
                        <ArrowRight className="h-4 w-4 text-rose-300" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {course.replacementCourse && !isPhasedOut && (
              <div className="rounded-xl border border-blue-400/20 bg-blue-400/10 p-4">
                <h3 className="mb-1 font-semibold text-blue-200">Equivalente en el Sílabo 2025</h3>
                <p className="text-sm text-zinc-300">Cuando este curso sea retirado, deberás cargar su equivalente.</p>
                <button
                  onClick={() => onCourseClick?.(course.replacementCourse!.code)}
                  className="mt-3 flex w-full items-center justify-between rounded-lg border border-blue-400/20 bg-black/20 p-3 text-left transition hover:bg-blue-400/10"
                >
                  <span>
                    <span className="block text-sm font-semibold">{course.replacementCourse.name}</span>
                    <span className="mt-1 block font-mono text-xs text-zinc-400">
                      {course.replacementCourse.code} · {course.replacementCourse.credits} cr
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-blue-300" />
                </button>
              </div>
            )}

            {course.isInjectedEquivalent && course.replacesEquiv2017Names && course.replacesEquiv2017Names.length > 0 && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-4">
                <h3 className="mb-2 flex items-center gap-2 font-semibold text-amber-200">
                  <AlertTriangle className="h-4 w-4" /> Equivalencia del Sílabo 2017
                </h3>
                <ul className="space-y-1 text-sm text-zinc-300">
                  {course.replacesEquiv2017Codes?.map((code, index) => (
                    <li key={code} className="flex gap-2">
                      <span className="font-mono text-xs text-zinc-400">{code}</span>
                      <span>{course.replacesEquiv2017Names?.[index]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="mb-3 font-semibold text-zinc-100">Prerrequisitos</h3>
              {course.prerequisites.length === 0 ? (
                <p className="text-sm text-zinc-400">No tiene prerrequisitos.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {course.prerequisites.map((code) => {
                    const missing = course.missingPrerequisites?.includes(code);
                    return (
                      <button
                        key={code}
                        onClick={() => onCourseClick?.(code)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs transition ${
                          missing
                            ? "border-rose-500/25 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                            : "border-emerald-500/25 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                        }`}
                      >
                        {missing ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        {code}
                      </button>
                    );
                  })}
                </div>
              )}
              {course.missingPrerequisites && course.missingPrerequisites.length > 0 && (
                <p className="mt-2 text-xs text-rose-300">Pendientes: {course.missingPrerequisites.length}</p>
              )}
            </div>
          </section>

          <section className="space-y-5 p-5 md:max-h-[min(72vh,680px)] md:overflow-y-auto">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="font-semibold">Estado actual</span>
                <span className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-zinc-200">
                  {STATUS_LABELS[course.status] ?? course.status}
                </span>
              </div>
              <button
                onClick={() => onToggleApprove(course.code)}
                className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 font-semibold transition ${
                  isApproved
                    ? "border border-rose-400/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20"
                    : "bg-gradient-to-r from-cyan-600 to-blue-600 text-white hover:opacity-90"
                }`}
              >
                {isApproved ? <Circle className="h-4 w-4" /> : <CheckCircle2 className="h-5 w-5" />}
                {isApproved ? "Quitar aprobación" : "Marcar como aprobado"}
              </button>
              {!isApproved && course.status !== "failed" && (
                <button
                  onClick={() => onMarkFailed(course.code)}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-4 py-3 font-semibold text-rose-200 transition hover:bg-rose-500/20"
                >
                  <Ban className="h-4 w-4" /> Marcar como desaprobado
                </button>
              )}
              {course.status === "failed" && (
                <p className="mt-3 text-center text-xs text-rose-300">Este intento está registrado como desaprobado.</p>
              )}
              {course.status === "locked" && course.missingPrerequisites?.length ? (
                <p className="mt-3 text-center text-xs text-zinc-400">
                  Se desbloqueará al aprobar los prerrequisitos pendientes.
                </p>
              ) : null}
            </div>

            <div>
              <h3 className="mb-3 font-semibold text-zinc-100">Desbloquea</h3>
              {unlockedCourses.length === 0 ? (
                <p className="text-sm text-zinc-400">Aprobar este curso no desbloquea otros cursos.</p>
              ) : (
                <div className="space-y-2">
                  {unlockedCourses.map((unlocked) => (
                    <button
                      key={unlocked.code}
                      onClick={() => onCourseClick?.(unlocked.code)}
                      className="group flex w-full items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-cyan-400/30 hover:bg-cyan-400/5"
                    >
                      <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300 transition-transform group-hover:translate-x-0.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{unlocked.name}</span>
                        <span className="font-mono text-xs text-zinc-400">{unlocked.code}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
