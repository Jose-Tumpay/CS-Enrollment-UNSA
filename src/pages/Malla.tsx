import { useState, useMemo, useCallback, useLayoutEffect, useRef } from "react";
import {
  useCurriculumEngine,
  is2025CourseNotYetActive,
} from "../hooks/useCurriculumEngine";
import { useStudentStore } from "../hooks/useStudentStore";
import { CourseCard } from "../components/CourseCard";
import { CourseDetailPanel } from "../components/CourseDetailPanel";
import { CourseWithStatus } from "../types";
import { motion, AnimatePresence } from "framer-motion";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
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
} from "lucide-react";

type ViewMode = "student" | "plan2017" | "plan2025";

interface PrerequisiteWire {
  sourceCode: string;
  targetCode: string;
  path: string;
  sourceStatus: CourseWithStatus["status"];
  targetStatus: CourseWithStatus["status"];
}

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: typeof User }[] = [
  { value: "student", label: "Mi Malla", icon: User },
  { value: "plan2017", label: "Sílabo 2017", icon: BookOpen },
  { value: "plan2025", label: "Sílabo 2025", icon: Layers },
];

export function Malla() {
  const engine = useCurriculumEngine();
  const { toggleCourseApproved, failCourses } = useStudentStore();

  const [viewMode, setViewMode] = useState<ViewMode>("student");
  const [layout, setLayout] = useState<"horizontal" | "vertical">("horizontal");
  const [search, setSearch] = useState("");
  const [filterComponent, setFilterComponent] = useState<string>("ALL");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const transformScale = useRef(1);
  const cardElements = useRef(new Map<string, HTMLButtonElement>());
  const [prerequisiteWires, setPrerequisiteWires] = useState<PrerequisiteWire[]>([]);
  const [wireViewBox, setWireViewBox] = useState("0 0 1 1");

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
  const connectedCodes = useMemo(() => {
    const connected = new Set<string>();
    if (!focusedCode) return connected;
    connected.add(focusedCode);
    for (const course of filteredCourses) {
      if (course.code === focusedCode) {
        course.prerequisites.forEach((code) => connected.add(code));
      } else if (course.prerequisites.includes(focusedCode)) {
        connected.add(course.code);
      }
    }
    return connected;
  }, [focusedCode, filteredCourses]);

  const refreshPrerequisiteWires = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;

    const boardRect = board.getBoundingClientRect();
    const boardWidth = board.scrollWidth;
    const boardHeight = board.scrollHeight;
    setWireViewBox(`0 0 ${Math.max(1, boardWidth)} ${Math.max(1, boardHeight)}`);
    const visibleCourses = new Map(filteredCourses.map((course) => [course.code, course]));
    const wires: PrerequisiteWire[] = [];

    for (const target of filteredCourses) {
      const targetElement = cardElements.current.get(target.code);
      if (!targetElement) continue;
      const targetRect = targetElement.getBoundingClientRect();
      const scale = transformScale.current;
      const targetX = (targetRect.left - boardRect.left) / scale;
      const targetY = (targetRect.top - boardRect.top + targetRect.height / 2) / scale;

      for (const prerequisiteCode of target.prerequisites) {
        const source = visibleCourses.get(prerequisiteCode);
        const sourceElement = cardElements.current.get(prerequisiteCode);
        if (!source || !sourceElement) continue;

        const sourceRect = sourceElement.getBoundingClientRect();
        const sourceX = (sourceRect.right - boardRect.left) / scale;
        const sourceY = (sourceRect.top - boardRect.top + sourceRect.height / 2) / scale;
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
    <div className="relative flex h-full flex-col overflow-hidden bg-transparent">
      {/* Top Bar */}
      <div className="p-4 md:px-6 border-b border-border bg-card z-10 shrink-0 space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Malla Curricular
            </h1>
            <p className="text-muted-foreground text-sm">{viewLabel}</p>
          </div>

          {/* View mode switcher */}
          <div className="flex bg-muted/50 rounded-lg p-1 border border-border gap-0.5">
            {VIEW_OPTIONS.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setViewMode(value)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                  viewMode === value
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Search + layout toggle */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar curso por nombre o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-input/30 border border-border rounded-lg pl-9 pr-4 py-2 text-sm focus:ring-2 focus:ring-primary/50 outline-none"
            />
          </div>

          <div className="flex bg-muted/50 rounded-lg p-1 border border-border">
            <button
              onClick={() => setLayout("horizontal")}
              className={`p-1.5 rounded-md transition-colors ${layout === "horizontal" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              title="Vista en Columnas"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayout("vertical")}
              className={`p-1.5 rounded-md transition-colors ${layout === "vertical" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              title="Vista en Lista"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-background border border-border text-xs rounded-full px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary"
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
            className="bg-background border border-border text-xs rounded-full px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">Todas las áreas</option>
            <option value="D">Capacidades de Aprendizaje (D)</option>
            <option value="E">Formación Humanística (E)</option>
            <option value="F">Estudios Específicos (F)</option>
            <option value="G">Estudios de Especialidad (G)</option>
          </select>

          {/* 2025 plan notice */}
          {viewMode === "plan2025" && (
            <span className="ml-auto text-xs bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-2.5 py-1 rounded-full font-medium">
              ⚠ Años 3–5: aún sin cohorte 2025 (en implementación)
            </span>
          )}
        </div>
      </div>

      {/* Grid Content */}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-transparent p-4 md:p-6">
        <TransformWrapper
          initialScale={0.9}
          minScale={0.4}
          maxScale={2.5}
          centerOnInit
          wheel={{ step: 0.12 }}
          panning={{ velocityDisabled: true }}
          doubleClick={{ disabled: true }}
          onTransformed={(_ref, state) => {
            if (Math.abs(state.scale - transformScale.current) > 0.001) {
              transformScale.current = state.scale;
              window.requestAnimationFrame(refreshPrerequisiteWires);
            }
          }}
          wrapperStyle={{ width: "100%", height: "100%", overflow: "hidden" }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              <div className="absolute right-6 top-6 z-20 flex items-center gap-1 rounded-xl border border-white/10 bg-zinc-950/80 p-1.5 shadow-lg backdrop-blur-md">
                <button onClick={() => zoomOut()} aria-label="Alejar malla" title="Alejar" className="rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white">
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button onClick={() => resetTransform()} aria-label="Centrar malla" title="Centrar" className="rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white">
                  <Maximize className="h-4 w-4" />
                </button>
                <button onClick={() => zoomIn()} aria-label="Acercar malla" title="Acercar" className="rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white">
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
              <p className="pointer-events-none absolute bottom-6 left-6 z-20 rounded-lg border border-white/10 bg-zinc-950/75 px-3 py-1.5 text-xs text-zinc-400 backdrop-blur-md">
                Arrastra para moverte · rueda para acercar
              </p>
              <TransformComponent
                wrapperClass="!h-full !w-full !cursor-grab active:!cursor-grabbing"
                contentClass={layout === "horizontal" ? "!w-max" : "!w-full"}
                contentStyle={{ minHeight: "100%" }}
              >
        {layout === "horizontal" ? (
          <div ref={boardRef} className="relative flex gap-10 min-w-max pb-10">
            <svg
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none z-0 w-full h-full overflow-visible"
              viewBox={wireViewBox}
              preserveAspectRatio="none"
              style={{ width: boardRef.current?.scrollWidth, height: boardRef.current?.scrollHeight }}
            >
              {prerequisiteWires.map((wire) => {
                const incoming = focusedCode === wire.targetCode;
                const outgoing = focusedCode === wire.sourceCode;
                const related = incoming || outgoing;
                const availableTransition =
                  wire.sourceStatus === "approved" && wire.targetStatus === "available";
                const stroke = incoming
                  ? "#f59e0b"
                  : outgoing
                    ? "#10b981"
                    : availableTransition
                      ? "#f59e0b"
                      : "#3f3f46";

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
                      opacity: focusedCode ? (related ? 1 : 0.04) : availableTransition ? 0.85 : 0.5,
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
                        deemphasized={!!focusedCode && !connectedCodes.has(course.code)}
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
          <div ref={boardRef} className="relative max-w-4xl mx-auto space-y-8 pb-10">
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
                          deemphasized={!!focusedCode && !connectedCodes.has(course.code)}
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
            </>
          )}
        </TransformWrapper>
      </div>

      <CourseDetailPanel
        course={selectedCourse}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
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
