# Contexto del Proyecto: CS-Enrollment-UNSA

## Stack y arquitectura

- React 19 + TypeScript + Vite + Tailwind CSS.
- Estado global en `src/context/StudentContext.tsx`, persistido en `localStorage` con la clave `student_profile_v4`.
- Lógica curricular centralizada en `src/hooks/useCurriculumEngine.ts`.
- Los datos de planes, equivalencias y reglas se encuentran en `src/data/` y `src/config/academicRules.ts`.

## Estado actual

La aplicación incluye la transición curricular 2017/2025, simulación regular y Recovery, historial semestral y copia de seguridad del perfil. El historial permite registrar, editar y eliminar periodos; los cambios se guardan en `student_profile_v4` mediante el contexto existente.

1. **Tipos — `src/types/index.ts`**
   - `SimulationMode`: `"regular" | "recovery"`.
   - `CourseStatus` incluye `"failed"`.
   - `EnrollmentSummary` incluye `totalCourses`.
2. **Reglas — `src/config/academicRules.ts`**
   - `recoverySemester`: máximo 2 cursos, 12 créditos y umbral de 15 estudiantes.
3. **Contexto — `src/context/StudentContext.tsx`**
   - El historial no se filtra por plan al cargar; admite migración desde V1–V3 a V4.
   - Incluye `failCourses`, `setSimulationMode`, `exportProfile` e `importProfile`.
   - La importación valida estructura y campos antes de guardar el perfil.
4. **Motor — `src/hooks/useCurriculumEngine.ts`**
   - Calcula el estado `failed` desde el último intento registrado.
   - En recovery incluye candidatos desaprobados, cursos retirados y equivalentes correspondientes; los aprobados se excluyen y solo son disponibles los que cumplen prerrequisitos y tienen `hoursLab <= 0`.
   - Recovery limita a 2 cursos y 12 créditos. Regular conserva los límites de 12–24 créditos.
   - Mantiene el cálculo de progreso, equivalencias y recomendaciones existente.
5. **Interfaz**
   - `src/pages/Simulador.tsx`: selector Regular A/B y Semestre C; límites, contador y advertencias dinámicos.
   - `src/pages/Historial.tsx`: registro de aprobados/desaprobados por periodo, edición de cursos y eliminación de semestres.
   - `src/pages/Malla.tsx`: "Mi Malla" usa la lista unificada `engine.courses` y permite marcar cursos desaprobados.
   - `src/components/CourseDetailPanel.tsx` y `src/components/CourseCard.tsx`: muestran y permiten registrar estado desaprobado.
   - `src/pages/Dashboard.tsx`: botones para exportar e importar perfiles JSON.

## Próximos pasos sugeridos

1. Ejecutar `npm run build` después de los cambios para validar TypeScript.
2. Probar casos borde de prerrequisitos: un curso jalado debe permanecer pendiente hasta registrarse como aprobado; revisar qué cursos desbloquea la simulación y cómo se refleja en el resumen.
3. Opcional: reducir el tamaño inicial mediante carga diferida de páginas (`lazy loading`).
4. Revisar visualmente los colores y accesibilidad de los estados `failed` y `recovery`.

## Instrucciones para continuar

- No reescribir `useCurriculumEngine.ts` ni `StudentContext.tsx` desde cero; aplicar cambios pequeños y preservar cálculos existentes.
- Ejecutar `npm run build` después de cambios.
- La versión de React instalada en `package.json` es 19.1.0 (no React 18).
- El servidor de desarrollo utiliza el puerto 5173 si está libre; puede elegir otro puerto si ya está ocupado.

## Reglas Dinámicas del Motor (No Hardcodear)

- `requiresAdminAction`: Se activa dinámicamente si un curso 2017 está retirado, no aprobado y NO tiene equivalente 2025.
- `Inyección 2025`: Cualquier curso 2025 se inyecta si su equivalente 2017 NO está aprobado.
- `requiresReopening`: Se activa dinámicamente si un curso 2017 retirado fue desaprobado y su equivalente 2025 aún no está activo por cohorte.

## Lógica del Motor Finalizada (No tocar sin tests)

El motor (`useCurriculumEngine.ts`) ahora opera de forma 100% dinámica. No hay códigos hardcodeados. Las reglas clave son:

1. **Inyección de Equivalentes:** Si un alumno de 2017 no aprobó un curso (sea porque lo jaló o nunca lo llevó) y este tiene
equivalente 2025, el curso 2025 se inyecta automáticamente en su malla.

2. **Requiere Reapertura:** Si un curso 2017 fue desaprobado y su equivalente 2025 no está activo por la regla de cohortes, se ofrece la opción de reapertura.
3. **Requiere Trámite:** Si un curso 2017 está retirado, no fue aprobado y NO tiene equivalente 2025, se muestra con un badge de advertencia y se permite simularlo bajo responsabilidad del alumno.
4. **Semestre C (Recovery):** Modo independiente que filtra solo cursos desaprobados/retirados sin laboratorio y aplica límites de 2 cursos / 12 créditos.
