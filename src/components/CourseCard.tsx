import { memo, useCallback } from 'react';
import { CourseWithStatus } from '../types';
import { motion } from 'framer-motion';
import { Check, Lock, AlertCircle, BookOpen, Ban } from 'lucide-react';

interface CourseCardProps {
  course: CourseWithStatus;
  onClick: (course: CourseWithStatus) => void;
  isSelected?: boolean;
  isBottleneck?: boolean;
  layout?: 'grid' | 'list';
  dimmed?: boolean; // for courses not yet active (e.g. Plan 2025 year 3-5)
  cardRef?: (code: string, element: HTMLButtonElement | null) => void;
  deemphasized?: boolean;
  onHover?: (code: string | null) => void;
}

export const CourseCard = memo(function CourseCard({
  course,
  onClick,
  isSelected,
  isBottleneck,
  layout = 'grid',
  dimmed = false,
  cardRef,
  deemphasized = false,
  onHover = () => undefined,
}: CourseCardProps) {
  const setCardRef = useCallback(
    (element: HTMLButtonElement | null) => cardRef?.(course.code, element),
    [cardRef, course.code],
  );
  const StatusIcon = ({
    approved: Check,
    locked: Lock,
    failed: AlertCircle,
    available: BookOpen,
    equivalent: AlertCircle,
    elective: BookOpen,
    phased_out: Ban,
  } as Record<string, typeof Check>)[course.status] ?? Lock;

  // A phased-out 2017 course: genuinely retired for the current enrollment
  // period (not just "has an equivalence somewhere" — most 2017 courses do,
  // whether or not they're actually retired yet).
  const isPhasedOut = !!(course.isRetiredForPeriod && course.status !== 'approved');
  const statusStyles: Record<string, { surface: string; border: string; text: string; glow?: string }> = {
    approved: {
      surface: 'bg-emerald-500/10',
      border: 'border-emerald-500/30',
      text: 'text-emerald-900 dark:text-emerald-50',
    },
    available: {
      surface: 'bg-amber-500/10',
      border: 'border-amber-500/40',
      text: 'text-amber-900 dark:text-amber-50',
      glow: 'shadow-[0_0_15px_rgba(245,158,11,0.15)]',
    },
    locked: {
      surface: 'bg-indigo-500/10',
      border: 'border-indigo-500/30 border-dashed',
      text: 'text-indigo-900 dark:text-indigo-100',
    },
    failed: {
      surface: 'bg-rose-500/10',
      border: 'border-rose-500/30',
      text: 'text-rose-900 dark:text-rose-50',
    },
    elective: {
      surface: 'bg-cyan-500/10',
      border: 'border-cyan-500/30',
      text: 'text-cyan-900 dark:text-cyan-50',
    },
  };
  const statusStyle = isPhasedOut || course.status === 'failed'
    ? statusStyles.failed
    : course.status === 'equivalent'
      ? statusStyles.elective
      : statusStyles[course.status] ?? statusStyles.locked;

  return (
    <motion.button
      ref={setCardRef}
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: deemphasized ? 0.1 : dimmed ? 0.45 : 1, scale: 1 }}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onClick(course)}
      onMouseEnter={() => onHover(course.code)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(course.code)}
      onBlur={() => onHover(null)}
      className={`
        relative z-10 w-full overflow-hidden rounded-2xl border bg-white/60 p-4 text-left backdrop-blur-md transition-all duration-200 group dark:bg-zinc-900/30
        ${statusStyle.border} ${statusStyle.text} ${statusStyle.glow ?? ''}
        ${isSelected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background shadow-lg' : 'hover:shadow-md'}
        ${layout === 'list' ? '' : 'h-full min-h-[140px]'}
        ${dimmed ? 'cursor-default' : ''}
      `}
    >
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 z-0 ${statusStyle.surface}`} />
      <div className={`relative z-10 flex w-full ${layout === 'list' ? 'items-center gap-4' : 'h-full min-h-[140px] flex-col'}`}>
      {/* Bottleneck Indicator */}
      {isBottleneck && course.status !== 'approved' && (
        <div
          className="absolute top-0 right-0 w-8 h-8 bg-amber-500/20 rounded-bl-full flex items-start justify-end p-1.5"
          title="Curso crítico (desbloquea muchos otros)"
        >
          <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        </div>
      )}

      {/* Simulated Indicator */}
      {course.simulated && (
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-primary" />
      )}

      {/* Phased-out stripe */}
      {isPhasedOut && (
        <div className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: 'repeating-linear-gradient(-45deg, transparent, transparent 8px, rgba(239,68,68,0.06) 8px, rgba(239,68,68,0.06) 16px)' }}
        />
      )}

      <div className={`flex justify-between items-start w-full ${layout === 'list' ? 'w-auto flex-1' : 'mb-2'}`}>
        <div className="font-mono text-xs opacity-70 font-semibold tracking-wider">{course.code}</div>
        <div className="flex items-center gap-1.5 rounded bg-white/60 px-2 py-0.5 text-xs font-medium backdrop-blur-sm dark:bg-zinc-950/50">
          <StatusIcon className={`w-3 h-3 ${course.status === 'approved' ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-600 dark:text-zinc-400'}`} />
          <span className="text-zinc-600 dark:text-zinc-400">{course.credits} cr</span>
        </div>
      </div>

      <div className={`flex-1 ${layout === 'list' ? 'flex items-center' : ''}`}>
        <h3 className={`font-bold leading-tight line-clamp-3 text-sm ${layout === 'list' ? 'line-clamp-1' : ''}`}>
          {course.name}
        </h3>
      </div>

      {/* Tags */}
      <div className={`flex flex-wrap gap-1 mt-auto w-full ${layout === 'list' ? 'w-auto mt-0' : 'pt-3'}`}>
        {course.isElective && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-background/40 border border-current/10">
            Electivo
          </span>
        )}
        {course.status === 'failed' && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            Desaprobado
          </span>
        )}
        {course.requiresReopening && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/25">
            Requiere Reapertura
          </span>
        )}
        {course.requiresAdminAction && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/25">
            Requiere trámite en Escuela
          </span>
        )}
        {course.isInjectedEquivalent && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            Equivalente Plan 2017
          </span>
        )}
        {course.replacedBy && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            Equivalente: {course.replacedBy}
          </span>
        )}
        {isPhasedOut && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/20">
            Descontinuado
          </span>
        )}
        {dimmed && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/20">
            En implementación
          </span>
        )}
        <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-background/40 border border-current/10 font-mono">
          Comp: {course.component}
        </span>
      </div>

      {/* Hover glow */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-tr from-transparent via-black/5 to-transparent pointer-events-none transition-opacity duration-500 dark:via-white/10" />
      </div>
    </motion.button>
  );
});
