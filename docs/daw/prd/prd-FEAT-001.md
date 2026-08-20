# Parent PRD: Crear perfil del prestador (nombre, rubro, foto)

| Metric | Value |
|--------|-------|
| Ticket | FEAT-001 |
| Date | 2026-08-19T19:55:59Z |
| Status | Split |

## Sub-tickets

| Sub-ticket | Title | PRD | Dependencies | Status |
|---|---|---|---|---|
| FEAT-001a | Autenticación del prestador (registro y login) | prd-FEAT-001a.md | none | active |
| FEAT-001b | Perfil del negocio del prestador | prd-FEAT-001b.md | depends on a | pending |

## Suggested implementation order
a → b

## Original context

Primer ticket funcional de TurnoApp. Cubre RF-01 del PRD maestro (`docs/daw/prd/PRD.md`) — crear
perfil del prestador con nombre del negocio, rubro y foto — y, como precondición necesaria, el
registro/login básico del prestador (no existía ningún mecanismo de cuenta en el proyecto). Se dividió
por Scope Check en DEFINE: 10 AC en un PRD original superaban el umbral de 5–7, y cubría dos módulos
independientes (autenticación y perfil de negocio).
