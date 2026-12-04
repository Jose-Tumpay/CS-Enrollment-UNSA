# Malla Curricular CS — UNSA

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Node](https://img.shields.io/badge/node-20.19.x%20%7C%2022.12%2B-brightgreen)](package.json)

**Sistema Inteligente de Planificación de Matrícula**
Escuela Profesional de Ciencia de la Computación — Universidad Nacional de San Agustín, Arequipa

Una aplicación web que ayuda a los estudiantes a planificar su matrícula considerando el cambio de currícula entre el **Sílabo 2017** y el **Sílabo 2025**, las equivalencias entre ambos planes, el retiro progresivo de cursos y las reprogramaciones oficiales.

<!-- 🔗 Reemplaza esto con tu link real cuando lo despliegues (Vercel/Netlify/GitHub Pages) -->
**[▶ Ver demo en vivo](https://cs-enrollment-unsa-kaml.vercel.app/progreso)** · [Reportar un bug](../../issues/new?labels=bug) · [Pedir una función](../../issues/new?labels=enhancement)

<!-- 🖼 Muy recomendado: agrega aquí un screenshot o GIF corto de la app.
     ![Vista de la malla](docs/screenshot-malla.png) -->

---

## Tabla de contenidos

- [¿Qué hace?](#qué-hace)
- [Stack tecnológico](#stack-tecnológico)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Ejecutar localmente](#ejecutar-localmente)
- [Cómo contribuir](#cómo-contribuir)
- [Lógica del retiro progresivo del Sílabo 2017](#lógica-del-retiro-progresivo-del-sílabo-2017)
- [Preguntas frecuentes](#preguntas-frecuentes)
- [Licencia](#licencia)

---

## ¿Qué hace?

- **Malla interactiva** — visualiza tu avance por año y semestre, con estados por curso (aprobado, disponible, bloqueado, retirado, sin equivalencia)
- **Simulador de matrícula** — en modo regular A/B valida prerrequisitos y advierte si la selección queda por debajo de 12 o supera 24 créditos
- **Modo Recovery (Semestre C)** — permite simular hasta 2 cursos y 12 créditos de cursos desaprobados o del Sílabo 2017 retirados y no aprobados (aunque no tengan un intento registrado), incluidos equivalentes 2025 pertinentes; exige prerrequisitos cumplidos y excluye cursos con horas de laboratorio
- **Historial semestral** — registra aprobaciones y desaprobaciones por año y semestre, permite buscar cursos de ambos planes, editar periodos y eliminarlos
- **Copia de seguridad** — exporta el perfil como JSON e importa un archivo validado desde el Dashboard; la importación reemplaza el perfil actual previa confirmación
- **Equivalencias curriculares** — para estudiantes del Sílabo 2017, incorpora en la malla los equivalentes 2025 que correspondan y estén activos por cohorte cuando el curso anterior no está aprobado
- **Solicitud de reapertura** — el Simulador permite solicitar incluir ciertos cursos 2017 retirados y desaprobados cuando no existe un equivalente 2025 o aún no está activo; la solicitud no equivale a autorización ni garantiza que se oferte en el periodo
- **Cursos sin equivalencia** — identifica cursos 2017 retirados sin equivalente y advierte cuando se requiere autorización manual de la Dirección de Escuela
- **Progreso académico** — estadísticas de avance por año, semestre y créditos
- **Sin backend** — todo funciona en el navegador con `localStorage`; no se envía ningún dato a un servidor

---

## Stack tecnológico

| Capa        | Tecnología                     |
| ----------- | -------------------------------|
| Framework   | React 19 + TypeScript          |
| Bundler     | Vite                           |
| Estilos     | Tailwind CSS v4                |
| Animaciones | Framer Motion                  |
| Iconos      | Lucide React                   |
| Routing     | Wouter                         |
| Estado      | React Context + `localStorage` |

---

## Estructura del proyecto

```text
src/
├── config/
│   └── academicRules.ts      # Reglas académicas configurables (créditos, años, fórmulas)
├── data/
│   ├── courses2017.ts        # Cursos del Sílabo 2017 (68 cursos)
│   ├── courses2025.ts        # Cursos del Sílabo 2025 (66 cursos)
│   ├── equivalencias.ts      # Tabla de equivalencias entre ambos planes
│   └── reprogramaciones.ts   # Reprogramaciones extraordinarias vigentes
├── hooks/
│   ├── useCurriculumEngine.ts  # Motor curricular principal (toda la lógica académica)
│   └── useStudentStore.ts      # Acceso al contexto del estudiante
├── context/
│   └── StudentContext.tsx    # Estado global del perfil del estudiante
├── pages/
│   ├── Malla.tsx             # Vista de la malla curricular
│   ├── Simulador.tsx         # Simulador de matrícula
│   ├── Historial.tsx         # Registro editable de resultados por semestre
│   ├── Progreso.tsx          # Estadísticas de avance
│   ├── Dashboard.tsx         # Página principal
│   ├── Ayuda.tsx             # Guía de uso y preguntas frecuentes
│   └── Onboarding.tsx        # Pantalla de bienvenida
└── components/
    ├── Layout.tsx            # Navegación lateral y barra móvil
    └── InteractiveTour.tsx   # Tour guiado para nuevos usuarios
```

---

## Ejecutar localmente

Requiere **Node.js `^20.19.0` o `>=22.12.0`** y npm, de acuerdo con el requisito de Vite 7.

```bash
# Clonar el repositorio
git clone https://github.com/Jose-Tumpay/CS-Enrollment-UNSA.git
cd CS-Enrollment-UNSA

# Instalar dependencias
npm install

# Iniciar el servidor de desarrollo
npm run dev
```

La app estará disponible en `http://localhost:<puerto>/` (Vite lo indica en la consola).

Otros comandos útiles:

```bash
npm run build      # build de producción
npm run serve      # sirve el build de producción localmente
```

---

## Cómo contribuir

¡Las contribuciones son bienvenidas! Lee [CONTRIBUTING.md](CONTRIBUTING.md) para la guía completa y [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) para las normas de la comunidad.

Las áreas donde más se necesita ayuda:

- **Datos**: verificar y corregir los datos de cursos, prerrequisitos y equivalencias
- **Bugs**: reportar o corregir comportamientos incorrectos del motor curricular
- **UI/UX**: mejorar la interfaz, accesibilidad y experiencia móvil
- **Nuevas funciones**: ver las [issues abiertas](../../issues)

No necesitas ser un experto en el proyecto para contribuir — corregir un dato de un curso o reportar un bug con buenos pasos de reproducción ya ayuda muchísimo.

---

## Lógica del retiro progresivo del Sílabo 2017

La cohorte 2024 es la última del Sílabo 2017. Su progresión determina qué años siguen activos:

- Año académico 2025 → se retiran los cursos de **1.er año** del Sílabo 2017
- Año académico 2026 → se retiran los cursos de **1.er y 2.do año**
- Año académico 2027 → se retiran los cursos de **1.er, 2.do y 3.er año**
- Año académico 2029 → el Sílabo 2017 queda completamente retirado

Fórmula: un curso del año `N` se retira cuando `añoDeMatrícula > 2023 + N`.

---

## Preguntas frecuentes

**¿Mis datos de matrícula se guardan en algún servidor?**
No. Todo se guarda en `localStorage` de tu navegador; nadie más tiene acceso a esa información.

**¿Solicitar la reapertura garantiza que podré matricular el curso?**
No. El Simulador registra la solicitud en tu perfil y la muestra en la simulación cuando corresponde; la reapertura y oferta del curso siguen sujetas al periodo y a la autorización académica que aplique.

**¿Es una herramienta oficial de la UNSA?**
No, es un proyecto independiente hecho por y para estudiantes. Ante cualquier duda oficial sobre tu matrícula, confirma siempre con la Escuela Profesional o la Oficina de Registros Académicos.

**Más preguntas** están respondidas dentro de la app, en la sección "Ayuda".

---

## Licencia

[MIT](LICENSE) — libre para usar, modificar y distribuir.

---

*Hecho por y para estudiantes de Ciencia de la Computación — UNSA Arequipa.*
