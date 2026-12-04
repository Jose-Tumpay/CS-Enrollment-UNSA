# Contexto del Proyecto: CS-Enrollment-UNSA

## Stack y arquitectura
- React 19 + TypeScript + Vite + Tailwind CSS.
- Estado global en `src/context/StudentContext.tsx`, persistido en `localStorage` con la clave `student_profile_v4`.
- Lógica curricular centralizada en `src/hooks/useCurriculumEngine.ts`.
- Los datos de planes, equivalencias y reglas se encuentran en `src/data/` y `src/config/academicRules.ts`.

## Estado actual
Los cambios de los pasos 1–3 y las funciones de historial y copia de seguridad están implementados. El último commit es `4d0f200` (`feat: add recovery simulator and profile backup`); el commit anterior es `d611324` (tipos, reglas del Semestre C y contexto V4).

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
   - `src/pages/Malla.tsx`: "Mi Malla" usa la lista unificada `engine.courses` y permite marcar cursos desaprobados.
   - `src/components/CourseDetailPanel.tsx` y `src/components/CourseCard.tsx`: muestran y permiten registrar estado desaprobado.
   - `src/pages/Dashboard.tsx`: botones para exportar e importar perfiles JSON.

## Verificación realizada
- `npm run build` finalizó correctamente. Vite muestra una advertencia no bloqueante sobre un bundle minificado mayor a 500 kB.
- Se verificó manualmente que un curso desaprobado sin laboratorio aparece como candidato del Semestre C.
- Se verificó exportación y una importación JSON válida.
- Durante la prueba del límite recovery, 3 cursos seleccionados mostraron 3/2 y la advertencia. La selección temporal fue limpiada.

## Próximos pasos sugeridos
1. Actualizar `README.md` para documentar Semestre C, cursos desaprobados y copia de seguridad JSON.
2. Probar casos borde de prerrequisitos: un curso jalado debe permanecer pendiente hasta registrarse como aprobado; revisar qué cursos desbloquea la simulación y cómo se refleja en el resumen.
3. Opcional: reducir el tamaño inicial mediante carga diferida de páginas (`lazy loading`).
4. Revisar visualmente los colores y accesibilidad de los estados `failed` y `recovery`.

## Instrucciones para continuar
- No reescribir `useCurriculumEngine.ts` ni `StudentContext.tsx` desde cero; aplicar cambios pequeños y preservar cálculos existentes.
- Ejecutar `npm run build` después de cambios.
- La versión de React instalada en `package.json` es 19.1.0 (no React 18).
- El servidor de desarrollo utiliza el puerto 5173 si está libre; puede elegir otro puerto si ya está ocupado.
