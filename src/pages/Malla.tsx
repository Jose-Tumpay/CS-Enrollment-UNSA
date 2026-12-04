import { useState, useMemo, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  useCurriculumEngine,
  is2025CourseNotYetActive,
} from "../hooks/useCurriculumEngine";
import { useStudentStore } from "../hooks/useStudentStore";
import { CourseCard } from "../components/CourseCard";
import { CourseDetailPanel } from "../components/CourseDetailPanel";
import { CourseWithStatus } from "../types";
import { motion, AnimatePresence } from "framer-motion";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import {
  Search,
  LayoutGrid,
  List,
  Filter,
  User,
  BookOpen,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize,
  GitBranch,
} from "lucide-react";

type ViewMode = "student" | "plan2017" | "plan2025";

interface PrerequisiteWire {
  sourceCode: string;
  targetCode: string;
  path: string;
  sourceStatus: CourseWithStatus["status"];
  targetStatus: CourseWithStatus["status"];
}

function getOffsetWithinBoard(
  element: HTMLElement,
  board: HTMLElement,
): { left: number; top: number } | null {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = element;

  while (current && current !== board) {
    left += current.offsetLeft;
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }

  return current === board ? { left, top } : null;
}

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: typeof User }[] = [
  { value: "student", label: "Mi Malla", icon: User },
  { value: "plan2017", label: "Sílabo 2017", icon: BookOpen },
  { value: "plan2025", label: "Sílabo 2025", icon: Layers },
];

export function Malla() {
  const engine = useCurriculumEngine();
  const { toggleCourseApproved, failCourses } = useStudentStore();
  const [initialCanvasPositionX] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? 20 : 140,
  );

  const [viewMode, setViewMode] = useState<ViewMode>("student");
  const [layout, setLayout] = useState<"horizontal" | "vertical">("horizontal");
  const [search, setSearch] = useState("");
  const [filterComponent, setFilterComponent] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [showAllWires, setShowAllWires] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const cardElements = useRef(new Map<string, HTMLButtonElement>());
  const [prerequisiteWires, setPrerequisiteWires] = useState<PrerequisiteWire[]>([]);
  const [wireViewBox, setWireViewBox] = useState("0 0 1 1");

  useEffect(() => {
    const clearHoveredCourse = () => setHoveredCode(null);
    window.addEventListener("blur", clearHoveredCourse);
    return () => window.removeEventListener("blur", clearHoveredCourse);
  }, []);

  const registerCard = useCallback((code: string, element: HTMLButtonElement | null) => {
    if (element) cardElements.current.set(code, element);
    else cardElements.current.delete(code);
  }, []);

  // Pick the course list based on view mode
  const sourceCourses = useMemo(() => {
    if (!engine) return [];
    if (viewMode === "plan2017") return engine.fullCourses2017;
    if (viewMode === "plan2025") return engine.fullCourses2025;
    return engine.courses;
  }, [engine, viewMode]);

  // Always derive the selected course from the LIVE list so status is never stale
  const selectedCourse: CourseWithStatus | null = useMemo(() => {
    if (!selectedCode || !engine) return null;
    return (
      engine.courses.find((c) => c.code === selectedCode) ??
      engine.fullCourses2017.find((c) => c.code === selectedCode) ??
      engine.fullCourses2025.find((c) => c.code === selectedCode) ??
      null
    );
  }, [selectedCode, engine]);

  const filteredCourses = useMemo(() => {
    return sourceCourses.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.code.toLowerCase().includes(search.toLowerCase());
      const matchComp =
        filterComponent === "ALL" || c.component === filterComponent;
      const matchStatus = filterStatus === "ALL" || c.status === filterStatus;
      return matchSearch && matchComp && matchStatus;
    });
  }, [sourceCourses, search, filterComponent, filterStatus]);

  const focusedCode = hoveredCode ?? selectedCode;
  const getFullDependencyFlow = useCallback((courseCode: string) => {
    const courseByCode = new Map(sourceCourses.map((course) => [course.code, course]));
    const dependentsByCode = new Map<string, string[]>();
    for (const course of sourceCourses) {
      for (const prerequisiteCode of course.prerequisites) {
        const dependents = dependentsByCode.get(prerequisiteCode) ?? [];
        dependents.push(course.code);
        dependentsByCode.set(prerequisiteCode, dependents);
      }
    }

    const ancestors = new Set<string>();
    const descendants = new Set<string>();
    const visitAncestors = (code: string) => {
      for (const prerequisiteCode of courseByCode.get(code)?.prerequisites ?? []) {
        if (ancestors.has(prerequisiteCode) || prerequisiteCode === courseCode) continue;
        ancestors.add(prerequisiteCode);
        visitAncestors(prerequisiteCode);
      }
    };
    const visitDescendants = (code: string) => {
      for (const dependentCode of dependentsByCode.get(code) ?? []) {
        if (descendants.has(dependentCode) || dependentCode === courseCode) continue;
        descendants.add(dependentCode);
        visitDescendants(dependentCode);
      }
    };

    visitAncestors(courseCode);
    visitDescendants(courseCode);
    return { ancestors, descendants };
  }, [sourceCourses]);
  const dependencyFlow = useMemo(
    () => focusedCode
      ? getFullDependencyFlow(focusedCode)
      : { ancestors: new Set<string>(), descendants: new Set<string>() },
    [focusedCode, getFullDependencyFlow],
  );
  const routeCodes = useMemo(() => {
    const codes = new Set([...dependencyFlow.ancestors, ...dependencyFlow.descendants]);
    if (focusedCode) codes.add(focusedCode);
    return codes;
  }, [dependencyFlow, focusedCode]);

  const refreshPrerequisiteWires = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;

    const boardWidth = board.clientWidth;
    const boardHeight = board.clientHeight;
    setWireViewBox(`0 0 ${Math.max(1, boardWidth)} ${Math.max(1, boardHeight)}`);
    const visibleCourses = new Map(filteredCourses.map((course) => [course.code, course]));
    const wires: PrerequisiteWire[] = [];

    for (const target of filteredCourses) {
      const targetElement = cardElements.current.get(target.code);
      if (!targetElement) continue;
      const targetOffset = getOffsetWithinBoard(targetElement, board);
      if (!targetOffset) continue;
      const targetX = targetOffset.left;
      const targetY = targetOffset.top + targetElement.offsetHeight / 2;

      for (const prerequisiteCode of target.prerequisites) {
        const source = visibleCourses.get(prerequisiteCode);
        const sourceElement = cardElements.current.get(prerequisiteCode);
        if (!source || !sourceElement) continue;

        const sourceOffset = getOffsetWithinBoard(sourceElement, board);
        if (!sourceOffset) continue;
        const sourceX = sourceOffset.left + sourceElement.offsetWidth;
        const sourceY = sourceOffset.top + sourceElement.offsetHeight / 2;
        const controlOffset = Math.max(36, Math.abs(targetX - sourceX) * 0.35);

        wires.push({
          sourceCode: prerequisiteCode,
          targetCode: target.code,
          path: `M ${sourceX} ${sourceY} C ${sourceX + controlOffset} ${sourceY}, ${targetX - controlOffset} ${targetY}, ${targetX} ${targetY}`,
          sourceStatus: source.status,
          targetStatus: target.status,
        });
      }
    }

    setPrerequisiteWires(wires);
  }, [filteredCourses]);

  useLayoutEffect(() => {
    let secondFrame = 0;
    let settleTimer = 0;
    const measure = () => refreshPrerequisiteWires();
    const firstFrame = window.requestAnimationFrame(() => {
      measure();
      secondFrame = window.requestAnimationFrame(measure);
    });
    settleTimer = window.setTimeout(measure, 320);
    window.addEventListener("resize", measure);

    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measure);
    if (boardRef.current) resizeObserver?.observe(boardRef.current);
    cardElements.current.forEach((element) => resizeObserver?.observe(element));

    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", measure);
      resizeObserver?.disconnect();
    };
  }, [refreshPrerequisiteWires, layout, viewMode]);

  if (!engine) return null;

  const semesters = [
    { y: 1, s: 1 },
    { y: 1, s: 2 },
    { y: 2, s: 1 },
    { y: 2, s: 2 },
    { y: 3, s: 1 },
    { y: 3, s: 2 },
    { y: 4, s: 1 },
    { y: 4, s: 2 },
    { y: 5, s: 1 },
    { y: 5, s: 2 },
  ];

  const viewLabel =
    viewMode === "student"
      ? `Mi Malla — Plan ${engine.activePlan}`
      : viewMode === "plan2017"
        ? "Sílabo 2017 — Vista Completa"
        : "Sílabo 2025 — Vista Completa";

  return (
    <div className="fixed inset-0 z-0 h-[100dvh] w-full overflow-hidden bg-transparent">
      {/* Top Bar */}
      <div className="pointer-events-auto absolute left-[calc(7rem+1rem)] right-4 top-4 z-50 m-0 max-h-[calc(100dvh-2rem)] space-y-3 overflow-y-auto rounded-2xl border border-black/10 bg-white/90 p-4 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80 max-[767px]:left-2 max-[767px]:right-2 max-[767px]:top-2 max-[767px]:max-h-[calc(100dvh-8rem)]">
        <div className="flex flex-col items-start justify-between gap-3 xl:flex-row xl:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Malla Curricular
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{viewLabel}</p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end xl:w-auto">
            {/* View mode switcher */}
            <div className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg border border-black/10 bg-white/50 p-1 dark:border-white/10 dark:bg-zinc-950/50">
              {VIEW_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setViewMode(value)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${
                    viewMode === value
                      ? "bg-black/5 text-zinc-900 shadow-sm dark:bg-white/10 dark:text-zinc-100"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={showAllWires}
              onClick={() => setShowAllWires((visible) => !visible)}
              className={`inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
                showAllWires
                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200"
                  : "border-black/10 bg-white/50 text-zinc-600 hover:text-zinc-900 dark:border-white/10 dark:bg-zinc-950/50 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              {showAllWires ? "Ocultar hilos" : "Ver todos los hilos"}
            </button>

            {viewMode === "plan2025" && (
              <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-400">
                ⚠ Años 3–5: aún sin cohorte 2025 (en implementación)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative w-full max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
            <input
              type="text"
              placeholder="Buscar curso por nombre o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-black/10 bg-white/50 py-2 pl-9 pr-4 text-sm text-zinc-800 outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-cyan-500/50 dark:border-white/10 dark:bg-zinc-950/50 dark:text-zinc-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filtrar cursos por estado"
              className="rounded-lg border border-black/10 bg-white/50 px-3 py-2 text-xs text-zinc-800 outline-none focus:ring-2 focus:ring-cyan-500/50 dark:border-white/10 dark:bg-zinc-950/50 dark:text-zinc-300"
            >
              <option value="ALL">Todos los estados</option>
              <option value="approved">Aprobados</option>
              <option value="failed">Desaprobados</option>
              <option value="available">Disponibles</option>
              <option value="locked">Bloqueados</option>
              <option value="elective">Electivos</option>
            </select>

            <select
              value={filterComponent}
              onChange={(e) => setFilterComponent(e.target.value)}
              aria-label="Filtrar cursos por área"
              className="max-w-full rounded-lg border border-black/10 bg-white/50 px-3 py-2 text-xs text-zinc-800 outline-none focus:ring-2 focus:ring-cyan-500/50 dark:border-white/10 dark:bg-zinc-950/50 dark:text-zinc-300"
            >
              <option value="ALL">Todas las áreas</option>
              <option value="D">Capacidades de Aprendizaje (D)</option>
              <option value="E">Formación Humanística (E)</option>
              <option value="F">Estudios Específicos (F)</option>
              <option value="G">Estudios de Especialidad (G)</option>
            </select>
          </div>

          <div className="flex w-fit shrink-0 rounded-lg border border-black/10 bg-white/50 p-1 lg:ml-auto dark:border-white/10 dark:bg-zinc-950/50">
            <button
              onClick={() => setLayout("horizontal")}
              className={`rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${layout === "horizontal" ? "bg-black/5 text-zinc-900 shadow-sm dark:bg-white/10 dark:text-zinc-100" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
              title="Vista en Columnas"
              aria-label="Vista en columnas"
              aria-pressed={layout === "horizontal"}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setLayout("vertical")}
              className={`rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${layout === "vertical" ? "bg-black/5 text-zinc-900 shadow-sm dark:bg-white/10 dark:text-zinc-100" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
              title="Vista en Lista"
              aria-label="Vista en lista"
              aria-pressed={layout === "vertical"}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid Content */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-transparent">
        <div className="pointer-events-none absolute bottom-4 right-4 z-50 flex flex-col items-end gap-2 max-[767px]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-black/10 bg-white/90 p-1.5 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80">
            <button onClick={() => transformRef.current?.zoomOut()} aria-label="Alejar malla" title="Alejar" className="rounded-lg p-2 text-zinc-700 transition hover:bg-black/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white">
              <ZoomOut className="h-4 w-4" />
            </button>
            <button onClick={() => transformRef.current?.resetTransform()} aria-label="Centrar malla" title="Centrar" className="rounded-lg p-2 text-zinc-700 transition hover:bg-black/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white">
              <Maximize className="h-4 w-4" />
            </button>
            <button onClick={() => transformRef.current?.zoomIn()} aria-label="Acercar malla" title="Acercar" className="rounded-lg p-2 text-zinc-700 transition hover:bg-black/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white">
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
          <p className="rounded-lg border border-black/10 bg-white/90 px-3 py-1.5 text-xs text-zinc-600 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/80 dark:text-zinc-400">
            Arrastra para moverte · rueda para acercar
          </p>
        </div>

        <TransformWrapper
          ref={transformRef}
          initialScale={1}
          minScale={0.5}
          maxScale={1.5}
          initialPositionX={initialCanvasPositionX}
          initialPositionY={80}
          centerOnInit={false}
          centerZoomedOut={true}
          limitToBounds={true}
          maxPositionX={initialCanvasPositionX}
          maxPositionY={80}
          smooth={false}
          wheel={{ step: 0.1 }}
          zoomAnimation={{ animationTime: 250, animationType: "linear" }}
          panning={{ velocityDisabled: false }}
          doubleClick={{ disabled: true }}
        >
          <TransformComponent
            wrapperClass="react-transform-wrapper !h-full !w-full !cursor-grab active:!cursor-grabbing"
            wrapperStyle={{ width: "100%", height: "100%", overflow: "hidden" }}
            contentClass={`react-transform-component ${layout === "horizontal" ? "!w-max" : "!w-full"}`}
            contentStyle={{ minHeight: "100%" }}
          >
        {layout === "horizontal" ? (
          <div ref={boardRef} onMouseLeave={() => setHoveredCode(null)} className="relative flex min-w-max gap-10 pl-32 pr-32 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-64 min-[768px]:pb-32 min-[768px]:pt-44">
            <svg
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none z-0 w-full h-full overflow-visible"
              viewBox={wireViewBox}
              preserveAspectRatio="none"
            >
              {prerequisiteWires.map((wire) => {
                const incoming = focusedCode === wire.targetCode;
                const outgoing = focusedCode === wire.sourceCode;
                const ancestorPath =
                  dependencyFlow.ancestors.has(wire.sourceCode) &&
                  dependencyFlow.ancestors.has(wire.targetCode);
                const descendantPath =
                  dependencyFlow.descendants.has(wire.sourceCode) &&
                  dependencyFlow.descendants.has(wire.targetCode);
                const ancestorLink = ancestorPath || (incoming && dependencyFlow.ancestors.has(wire.sourceCode));
                const descendantLink = descendantPath || (outgoing && dependencyFlow.descendants.has(wire.targetCode));
                const related = incoming || outgoing || ancestorPath || descendantPath;
                const availableTransition =
                  wire.sourceStatus === "approved" && wire.targetStatus === "available";
                const stroke = ancestorLink
                  ? "#f59e0b"
                  : descendantLink
                    ? "#39ff88"
                    : incoming
                      ? "#f59e0b"
                      : outgoing
                        ? "#39ff88"
                        : availableTransition
                          ? "#f59e0b"
                          : "#3f3f46";
                const baseOpacity = showAllWires
                  ? 0.3
                  : focusedCode && availableTransition
                    ? 0.85
                    : 0;

                return (
                  <motion.path
                    key={`${wire.sourceCode}-${wire.targetCode}`}
                    d={wire.path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={related ? 3.25 : availableTransition ? 2 : 1.5}
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{
                      pathLength: 1,
                      opacity: focusedCode
                        ? related
                          ? 1
                          : showAllWires
                            ? 0.3
                            : 0.1
                        : baseOpacity,
                    }}
                    transition={{ pathLength: { duration: 0.55, ease: "easeInOut" }, opacity: { duration: 0.2 } }}
                  />
                );
              })}
            </svg>
            {semesters.map(({ y, s }) => {
              const colCourses = filteredCourses.filter(
                (c) => c.year === y && c.semester === s,
              );
              if (colCourses.length === 0 && search !== "") return null;

              return (
                <div
                  key={`${y}-${s}`}
                  className="relative z-[1] w-72 flex-shrink-0 flex flex-col gap-8"
                >
                  <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-md pb-2 pt-1 border-b border-border/50 mb-2">
                    <h3 className="font-bold text-sm text-muted-foreground">
                      Año {y} — Semestre {s === 1 ? "A" : "B"}
                    </h3>
                    {viewMode === "plan2025" && y > 2 && (
                      <span className="text-[10px] text-amber-500 font-medium">
                        En implementación
                      </span>
                    )}
                  </div>
                  <AnimatePresence mode="popLayout">
                    {colCourses.map((course) => (
                      <CourseCard
                        key={course.code}
                        cardRef={registerCard}
                        course={course}
                        onClick={(c) => {
                          setSelectedCode(c.code);
                          setDetailOpen(true);
                        }}
                        onHover={setHoveredCode}
                        deemphasized={!!focusedCode && !routeCodes.has(course.code)}
                        isSelected={selectedCode === course.code}
                        isBottleneck={engine.bottleneckCourses.some(
                          (bc) => bc.code === course.code,
                        )}
                        layout="grid"
                        dimmed={
                          viewMode === "plan2025" &&
                          is2025CourseNotYetActive(
                            course,
                            engine.enrollmentTarget.year,
                          )
                        }
                      />
                    ))}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        ) : (
          <div ref={boardRef} onMouseLeave={() => setHoveredCode(null)} className="relative mx-auto max-w-4xl space-y-8 pl-32 pr-32 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-64 min-[768px]:pb-32 min-[768px]:pt-44">
            {semesters.map(({ y, s }) => {
              const colCourses = filteredCourses.filter(
                (c) => c.year === y && c.semester === s,
              );
              if (colCourses.length === 0) return null;

              return (
                <div key={`${y}-${s}`} className="space-y-3">
                  <h3 className="font-bold text-lg border-b border-border pb-2 sticky top-0 bg-background/90 backdrop-blur-md z-10 flex items-center gap-2">
                    Año {y} — Semestre {s === 1 ? "A" : "B"}
                    {viewMode === "plan2025" && y > 2 && (
                      <span className="text-xs font-normal text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                        En implementación
                      </span>
                    )}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <AnimatePresence mode="popLayout">
                      {colCourses.map((course) => (
                        <CourseCard
                          key={course.code}
                          cardRef={registerCard}
                          course={course}
                          onClick={(c) => {
                            setSelectedCode(c.code);
                            setDetailOpen(true);
                          }}
                          onHover={setHoveredCode}
                          deemphasized={!!focusedCode && !routeCodes.has(course.code)}
                          isSelected={selectedCode === course.code}
                          isBottleneck={engine.bottleneckCourses.some(
                            (bc) => bc.code === course.code,
                          )}
                          layout="list"
                          dimmed={
                            viewMode === "plan2025" &&
                            is2025CourseNotYetActive(
                              course,
                              engine.enrollmentTarget.year,
                            )
                          }
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </TransformComponent>
        </TransformWrapper>
      </div>

      <CourseDetailPanel
        course={selectedCourse}
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedCode(null);
          setHoveredCode(null);
        }}
        onToggleApprove={(code) => {
          toggleCourseApproved(code);
        }}
        onMarkFailed={(code) => failCourses([code])}
        unlockedCourses={
          selectedCourse ? engine.unlockedBy(selectedCourse.code) : []
        }
        onCourseClick={(code) => setSelectedCode(code)}
      />
    </div>
  );
}
