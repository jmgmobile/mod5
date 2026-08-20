# PRD FEAT-001b: Perfil del negocio del prestador

| Field | Value |
|-------|-------|
| Ticket | FEAT-001b |
| Tracker | none |
| Date | 2026-08-19T19:55:59Z |
| PRD loops | 0 |

## Context and Problem

Sub-ticket `b` de FEAT-001 (ver `docs/daw/prd/prd-FEAT-001.md`), dependiente de FEAT-001a
(autenticación del prestador). Cubre RF-01 del PRD maestro (`docs/daw/prd/PRD.md`): un prestador ya
autenticado necesita crear y mantener el perfil de su negocio (nombre, rubro y foto), que es el dato
mínimo que un cliente ve al acceder al link público del negocio (AC-09 del PRD maestro).

## Goals

- Que un prestador autenticado pueda crear el perfil de su negocio (nombre, rubro, foto opcional).
- Que pueda editarlo después.
- Que un cliente anónimo vea ese perfil en el link público del negocio, exactamente como el
  prestador lo guardó.

## Functional Requirements

- FR-01: El sistema debe permitir a un prestador autenticado crear el perfil de su negocio
  indicando nombre del negocio y rubro.
- FR-02: El sistema debe permitir al prestador seleccionar el rubro de su negocio de una lista
  predefinida: Peluquería, Yoga, Entrenamiento personal, Masajes, Otro.
- FR-03: El sistema debe permitir al prestador subir una foto de perfil del negocio en formato JPG
  o PNG de hasta 5 MB.
- FR-04: El sistema debe permitir al prestador dejar la foto vacía al crear el perfil, mostrando en
  su lugar un placeholder con la sigla (iniciales) del nombre del negocio.
- FR-05: El sistema debe permitir al prestador editar los datos de su perfil ya creado (nombre del
  negocio, rubro y foto).

## Non-Functional Requirements

- NFR-01: El sistema no debe exponer el perfil de un prestador para lectura de edición ni permitir
  su modificación a otro prestador distinto del dueño, ni siquiera por manipulación del
  identificador en la URL (alineado con RNF-03 del PRD maestro).
- NFR-02: La validación de formato (JPG/PNG) y tamaño (≤ 5 MB) de la foto debe aplicarse en el
  servidor, no solo en el frontend.

## Acceptance Criteria

- AC-01 (FR-01, FR-02, FR-04): WHEN un prestador autenticado sin perfil de negocio aún creado envía
  nombre del negocio y rubro (de la lista predefinida de FR-02) sin foto, THE system SHALL crear el
  perfil y mostrar un placeholder con las iniciales del nombre del negocio en lugar de la foto.
- AC-02 (FR-01, FR-02, FR-03): WHEN un prestador autenticado envía nombre del negocio, rubro y una
  foto JPG o PNG de 5 MB o menos, THE system SHALL crear el perfil con esa foto.
- AC-03 (FR-03): IF el prestador intenta subir un archivo que no es JPG/PNG o que supera los 5 MB,
  THEN THE system SHALL rechazar la subida y mostrar un mensaje indicando el formato y tamaño
  aceptados, sin crear ni modificar el perfil.
- AC-04 (FR-05): WHEN un prestador autenticado edita el nombre del negocio, el rubro o la foto de un
  perfil ya creado y guarda los cambios, THE system SHALL actualizar el perfil con los nuevos
  valores, dejando el resto de los datos sin cambios.
- AC-05 (FR-01): WHEN un cliente accede al link público del negocio, THE system SHALL mostrar el
  nombre del negocio, el rubro y la foto (o el placeholder con las iniciales, si no hay foto) con
  los mismos valores guardados por el prestador. *(equivale a AC-09 del PRD maestro, RF-01)*
- AC-06 (NFR-01): IF un prestador autenticado intenta acceder o editar el perfil de otro prestador,
  ya sea vía la interfaz o manipulando el identificador en la URL, THEN THE system SHALL denegar el
  acceso y devolver un error de autorización, sin exponer ningún dato del perfil ajeno.

## Out of Scope

- Registro y login del prestador: cubierto por FEAT-001a.
- Recuperación de contraseña, verificación de email, login social: cubiertos (o no) por FEAT-001a.
- Edición y borrado de servicios (RF-02 a RF-04 del PRD maestro), disponibilidad (RF-05, RF-06) y
  calendario (RF-14 en adelante): son tickets posteriores.
- Recorte/edición de imagen (crop, filtros): se sube la foto tal cual, solo se valida formato y peso.

## Risks and Mitigations

- Riesgo: al depender de FEAT-001a, un cambio en el modelo de `Prestador` de ese ticket impacta este
  → mitigación: revisar en PLAN el modelo de datos definido por FEAT-001a antes de implementar.
- Riesgo: subir fotos sin validación server-side habilita subir archivos maliciosos o de gran tamaño
  → mitigación: NFR-02, validación de tipo MIME y tamaño en el backend, cubierta también en
  `daw-security-sast`.
- Riesgo: exponer accidentalmente el perfil de un prestador a otro (edición cruzada) → mitigación:
  NFR-01 / AC-06, cubierto en el threat model de PLAN.

## Dependencies

- Depende de FEAT-001a (autenticación del prestador): este ticket asume que ya existe un mecanismo
  de registro/login y que las acciones de FR-01 y FR-05 requieren un prestador autenticado.
- Deriva de y referencia directamente al PRD maestro (`docs/daw/prd/PRD.md`): RF-01 (crear perfil),
  RNF-03 (aislamiento entre prestadores), AC-09 (perfil visible al cliente) y AC-20 (denegar acceso
  cruzado entre prestadores). Este PRD detalla e implementa esos ítems; no los redefine.
