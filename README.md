# Numera

**Plataforma de práctica de matemáticas para 1° a 4° básico que ajusta la dificultad a cada estudiante.**

[![Demo en vivo](https://img.shields.io/badge/demo-en%20vivo-1D3A8A?style=for-the-badge)](https://nacho12123.github.io/Numera/)
[![Tests y despliegue](https://github.com/Nacho12123/Numera/actions/workflows/deploy.yml/badge.svg)](https://github.com/Nacho12123/Numera/actions/workflows/deploy.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)

🔗 **Pruébalo:** https://nacho12123.github.io/Numera/

![Portada de Numera](docs/portada.png)

---

## El problema

En una sala de 30 estudiantes hay 30 ritmos distintos. Con la misma guía para todos, algunos se aburren y otros se quedan atrás, y el docente no alcanza a revisar cada cuaderno a tiempo para intervenir.

## La solución

Numera tiene dos caras:

- **Para el estudiante:** sesiones cortas de 10 ejercicios jugables, con puntos, rachas y medallas. Cada respuesta ajusta el nivel del ejercicio siguiente.
- **Para el docente:** un panel con el dominio del curso por habilidad, la actividad semanal y alertas de quién necesita apoyo.

| Ejercicio en el celular | Panel docente |
|---|---|
| ![Ejercicio](docs/ejercicio-movil.png) | ![Panel docente](docs/panel-docente.png) |

## Funcionalidades

- **17 habilidades de 1° a 4° básico**, organizadas según los ejes de las Bases Curriculares: Números y operaciones, Patrones y álgebra, Geometría y Medición.
- **Ejercicios generados al azar en 5 niveles de dificultad**, con apoyo visual: puntos para contar, bloques base diez, figuras, fracciones y cuadrículas de área y perímetro.
- **Distractores pedagógicos:** las alternativas incorrectas reflejan errores típicos, como olvidar la reserva o confundir área con perímetro.
- **Motor adaptativo explicable**, con un simulador interactivo en la página "Cómo se adapta".
- **Gamificación:** puntos por nivel y racha, y 7 medallas.
- **Panel docente:** indicadores clave, dominio por habilidad con umbral, actividad semanal, alertas y una tabla ordenable con mapa de calor.
- **Bilingüe** (español e inglés), **responsive** y **accesible**: navegación por teclado (teclas 1–4 para responder), foco visible, `aria-live` para el feedback y respeto a `prefers-reduced-motion`.

## Cómo funciona el motor adaptativo

Usa un **modelo de Rasch** (teoría de respuesta al ítem) con actualización tipo **Elo**:

```
P(acierto) = 1 / (1 + e^-(θ − b))
```

- `θ` es la habilidad estimada del estudiante en cada habilidad, y `b` es la dificultad del nivel (1 a 5).
- Después de cada respuesta, `θ` se ajusta según lo sorprendente que fue el resultado. Las primeras respuestas pesan más, y una respuesta rápida y correcta cuenta como evidencia un poco más fuerte.
- El siguiente ejercicio se elige en el nivel con **probabilidad de acierto más cercana al 70 %**: desafiante, pero alcanzable.
- La habilidad siguiente se sortea dando más peso a las menos dominadas, sin repetir la anterior (**práctica intercalada**).

El código está en [`src/engine/adaptive.ts`](src/engine/adaptive.ts) y tiene tests en [`src/engine/engine.test.ts`](src/engine/engine.test.ts).

## Versión de producción

Además de la demo, Numera tiene un modo con cuentas reales sobre **Supabase**:

- **Docentes:** crean cursos, agregan estudiantes, imprimen tarjetas de acceso y cartas para apoderados, y ven el panel con datos reales.
- **Estudiantes:** entran sin correo, con el código del curso y una clave de 3 dibujos. Su progreso se guarda en la nube.
- **Apoderados:** vinculan a su hijo con un código, dan la autorización en línea, ven su avance y pueden retirar la autorización, lo que borra los datos.
- **Privacidad por diseño:** seguridad por fila (RLS) en todas las tablas, claves cifradas con bcrypt, bloqueo por intentos fallidos, datos mínimos y nada se guarda sin autorización del apoderado.

El esquema está en [`supabase/migrations`](supabase/migrations), las reglas de seguridad se prueban automáticamente en [`supabase/rls.test.ts`](supabase/rls.test.ts) y la guía de configuración está en [`docs/PRODUCCION.md`](docs/PRODUCCION.md).

## Stack

| Capa | Tecnología |
|---|---|
| UI | React 18 + TypeScript |
| Build | Vite |
| Rutas | React Router (HashRouter, compatible con GitHub Pages) |
| Backend | Supabase: PostgreSQL, Auth y Row Level Security |
| Tests | Vitest + PGlite (pruebas de seguridad de la base de datos) |
| Gráficos | SVG propio, sin librerías |
| Tipografías | Bricolage Grotesque y Lexend (autoalojadas) |
| CI/CD | GitHub Actions → GitHub Pages |

## Diseño

La identidad visual se inspira en el **cuaderno cuadriculado de matemáticas**: papel con cuadrícula, la línea roja del margen, tinta azul de lápiz pasta y amarillo de destacador para lo importante. Para el texto se usa **Lexend**, una tipografía diseñada para mejorar la fluidez lectora.

## Ejecutar localmente

```bash
git clone https://github.com/Nacho12123/Numera.git
cd Numera
npm install
npm run dev      # servidor de desarrollo
npm test         # tests del motor y de seguridad de la base de datos
npm run build    # build de producción en dist/
```

Para que el formulario de "Solicitar demo" envíe a tu correo, completa `CONTACT_EMAIL` en [`src/config.ts`](src/config.ts).

## Estructura

```
src/
├── engine/        # Generadores de ejercicios, motor adaptativo, medallas y progreso
├── lib/           # Cliente de Supabase, autenticación y API
├── data/          # Curso simulado para el panel docente
├── components/    # Tarjeta de pregunta, visuales SVG, gráficos y layout
├── pages/         # Portada, práctica, sesión, panel docente y motor
│   └── app/       # Producción: ingreso, docentes, estudiantes, apoderados, textos legales
└── i18n/          # Textos en español e inglés
supabase/
├── migrations/    # Esquema SQL, RLS y funciones
└── rls.test.ts    # Pruebas de seguridad con PGlite
```

## Notas

- Sin configurar Supabase, el sitio funciona como **demo**: el progreso se guarda en el navegador (`localStorage`) y el panel docente usa un curso simulado.
- El proyecto nació como *Saintbit Mate*. La versión 1 (HTML/CSS/JS sin frameworks) está conservada en la rama [`v1-legacy`](https://github.com/Nacho12123/Numera/tree/v1-legacy).

## Autor

**Ignacio Cartes**, estudiante de Ingeniería en Informática.
[GitHub](https://github.com/Nacho12123)

© 2026 Ignacio Cartes. Todos los derechos reservados.
