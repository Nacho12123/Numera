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

## Stack

| Capa | Tecnología |
|---|---|
| UI | React 18 + TypeScript |
| Build | Vite |
| Rutas | React Router (HashRouter, compatible con GitHub Pages) |
| Tests | Vitest |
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
npm test         # tests del motor
npm run build    # build de producción en dist/
```

Para que el formulario de "Solicitar demo" envíe a tu correo, completa `CONTACT_EMAIL` en [`src/config.ts`](src/config.ts).

## Estructura

```
src/
├── engine/        # Generadores de ejercicios, motor adaptativo, medallas y progreso
├── data/          # Curso simulado para el panel docente
├── components/    # Tarjeta de pregunta, visuales SVG, gráficos y layout
├── pages/         # Portada, práctica, sesión, panel docente y motor
└── i18n/          # Textos en español e inglés
```

## Notas

- Es una **demo de portafolio**: el progreso se guarda solo en el navegador (`localStorage`), y el curso del panel docente usa datos simulados.
- El proyecto nació como *Saintbit Mate*. La versión 1 (HTML/CSS/JS sin frameworks) está conservada en la rama [`v1-legacy`](https://github.com/Nacho12123/Numera/tree/v1-legacy).

## Autor

**Ignacio Cartes**, estudiante de Ingeniería en Informática.
[GitHub](https://github.com/Nacho12123)

© 2026 Ignacio Cartes. Todos los derechos reservados.
