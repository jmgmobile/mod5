# AGENTS.md — project context

---

## Language

> Working language: `Español — todos los artefactos (PRDs, specs, ADRs, reportes, commits, status
> lines) se escriben en español.`

---

## What this project is

TurnoApp es una web para que negocios de servicios (peluquerías, yoga, entrenadores personales)
gestionen turnos y disponibilidad sin coordinar por WhatsApp. Los clientes reservan online viendo
disponibilidad real, sin registrarse ni esperar respuesta del prestador.

**Reference PRD:** `docs/daw/prd/PRD.md`

---

## Stack

| Field | Value |
|-------|-------|
| Language | TypeScript |
| Runtime | Node.js 20 (LTS) |
| Framework | React 18 (frontend) + Express (backend) |
| Database | PostgreSQL 16 |
| Test runner | Jest (unit/integración) + Playwright (E2E) |
| Linter / formatter | ESLint + Prettier |
| Package manager | npm |

### Cómo correr

```
npm install
npm run dev
npm test
```

---

## Architecture conventions

**DAW validates your code against this section** during the CODE phase, via `daw-validate-arch`.

- **Folder structure:**
  ```
  src/
    routes/       → endpoints, valida input, sin lógica de negocio
    services/     → lógica de negocio (ej. calcular disponibilidad, validar cancelación)
    repositories/ → acceso a PostgreSQL, únicas funciones que tocan la DB
    models/       → tipos/entidades compartidas (Turno, Prestador, Servicio, Reserva)
  frontend/
    components/   → UI en React, nunca llama a la DB directo, solo a la API del backend
  ```
- **Layer separation:** el flujo siempre es `routes → services → repositories`, en ese orden; nunca
  se salta una capa (ej. una route no llama directo a un repository, un component nunca llama a la
  DB).
- **Error handling:** clases de error tipadas (ej. `NotFoundError`, `ForbiddenError`); nunca un
  `catch` vacío.
- **Naming:** funciones y variables en inglés (código); archivos en kebab-case; componentes React en
  PascalCase. Comentarios, PRDs, specs y commits en español (ver Language).
- **Dependencies:** no agregar librerías nuevas sin justificarlas en el spec.

---

## Code conventions

- No `any`. Si es inevitable, va acompañado de un comentario explicando por qué.
- Funciones puras siempre que sea posible; efectos secundarios en los bordes (routes/repositories).
- Comentarios solo cuando el *por qué* no es obvio a partir del código.

---

## What NOT to do in this project

- No implementar pagos online (Fuera de Alcance del PRD).
- No soportar múltiples prestadores o empleados por negocio: cada negocio tiene un único prestador.
- No enviar recordatorios automáticos por WhatsApp o SMS.
- No exponer datos ni calendario de un prestador a otro prestador, ni siquiera por manipulación de
  URL (AC-20).
- No exponer los datos de una reserva a un cliente distinto del que la realizó, ni siquiera por
  manipulación del identificador en la URL (AC-21).

---

## Domain glossary

- **Prestador:** dueño/a del negocio de servicios (peluquero, instructor de yoga, entrenador
  personal). Único administrador de su cuenta, sus servicios y su disponibilidad.
- **Cliente:** persona que reserva un turno con un prestador. No necesita registrarse.
- **Servicio:** ítem que ofrece el prestador (nombre, duración en minutos, precio opcional).
- **Turno / Reserva:** ocupación de un horario disponible por parte de un cliente para un servicio
  específico.
- **Disponibilidad:** rango de días y horarios en los que el prestador acepta reservas.
- **Bloqueo:** fecha u horario específico que el prestador marca como no disponible, aun dentro de
  su disponibilidad habitual.

---

> ℹ️ **What does NOT belong in this file, because DAW provides it:** the order work happens in, when
> the spec gets written, when tests run, when to commit, what it takes to move between phases. All
> of that lives in `.daw/` and applies on its own.

<!-- BEGIN DAW (managed by DAW — do not edit by hand) -->
# DAW — Dilux Agentic Workflow

This repo uses **DAW**: an agent-driven development pipeline with the phases
`CLASSIFY → DEFINE → PLAN → CODE → VERIFY → RELEASE`.

Before answering, read `.daw/orchestrator.md` and run its Boot Sequence. It is a strict state
machine: it decides what you are allowed to do based on the phase recorded in `.daw-state.json`.

The project's own context — stack, architecture, domain — is elsewhere in this file. It lives here,
in `AGENTS.md`, and not in any one tool's file, on purpose: it is tool-agnostic and comes along
unchanged when the pipeline is ported to another agent.
<!-- END DAW -->
