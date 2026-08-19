# PRD FEAT-001a: Autenticación del prestador (registro y login)

| Field | Value |
|-------|-------|
| Ticket | FEAT-001a |
| Tracker | none |
| Date | 2026-08-19T19:55:59Z |
| PRD loops | 0 |

## Context and Problem

Sub-ticket `a` de FEAT-001 (ver `docs/daw/prd/prd-FEAT-001.md`). No existe todavía ningún mecanismo
de alta de cuenta en el proyecto, y el PRD maestro (`docs/daw/prd/PRD.md`) asume en AC-20 que "el
prestador A está autenticado". Este ticket resuelve esa precondición: permite que una persona se
registre como prestador y luego inicie sesión, como base para que exista un "prestador autenticado"
en el resto del sistema (empezando por FEAT-001b, crear el perfil del negocio).

## Goals

- Que una persona pueda crear una cuenta de prestador con email y contraseña.
- Que un prestador registrado pueda autenticarse y obtener una sesión válida para operar el resto
  del sitio.

## Functional Requirements

- FR-01: El sistema debe permitir a una persona registrarse como prestador indicando email y
  contraseña.
- FR-02: El sistema debe permitir a un prestador registrado autenticarse (login) con email y
  contraseña.

## Non-Functional Requirements

- NFR-01: La contraseña del prestador debe almacenarse siempre hasheada; el sistema nunca debe
  guardar ni loguear contraseñas en texto plano.
- NFR-02: La sesión del prestador autenticado debe manejarse mediante un token de sesión que no quede
  expuesto en la URL.

## Acceptance Criteria

- AC-01 (FR-01): WHEN una persona envía un email no registrado junto con una contraseña válida en el
  formulario de registro, THE system SHALL crear una nueva cuenta de prestador y autenticarlo.
- AC-02 (FR-01): IF una persona intenta registrarse con un email ya utilizado por otro prestador,
  THEN THE system SHALL rechazar el registro y mostrar un mensaje indicando que el email ya está en
  uso.
- AC-03 (FR-02): WHEN un prestador registrado envía su email y contraseña correctos en el formulario
  de login, THE system SHALL autenticarlo y darle una sesión válida.
- AC-04 (FR-02): IF un prestador envía credenciales incorrectas en el login, THEN THE system SHALL
  rechazar el acceso y mostrar un mensaje de error genérico, sin indicar si el email existe o no.

## Out of Scope

- Recuperación de contraseña ("olvidé mi contraseña").
- Verificación de email por link/código.
- Login social (Google, Facebook, etc.).
- Crear o editar el perfil del negocio: es FEAT-001b.
- Múltiples prestadores o usuarios por cuenta de negocio (fuera de alcance del PRD maestro).

## Risks and Mitigations

- Riesgo: define el modelo de datos base de `Prestador` (cuenta) que FEAT-001b y el resto del
  proyecto van a extender → mitigación: revisar el modelo en PLAN contra los requerimientos de
  FEAT-001b antes de implementar.
- Riesgo: manejo inseguro de contraseñas o sesiones → mitigación: NFR-01/NFR-02, cubierto también en
  `daw-security-sast` y en el threat model de PLAN.

## Dependencies

- Ninguna dependencia externa. Es el primer ticket ejecutado del proyecto.
- Es la base de la que depende FEAT-001b (perfil del negocio, necesita un prestador autenticado).
- Referencia AC-20 del PRD maestro (`docs/daw/prd/PRD.md`), que asume la existencia de un "prestador
  autenticado": este ticket implementa esa precondición.
