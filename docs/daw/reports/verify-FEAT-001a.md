# Verify FEAT-001a: Autenticación del prestador (registro y login)

| Field | Value |
|-------|-------|
| Ticket | FEAT-001a |
| PRD | docs/daw/prd/prd-FEAT-001a.md |
| Spec | docs/daw/specs/spec-FEAT-001a.md |

## Ronda 1 — 2026-08-19 — BLOCKED

**Veredicto: BLOCKED — FAILs: 1 (F-VER-03) · WARNs: 0 bloqueantes · PASSes: 20**

### F-VER-01 — Trazabilidad PRD → Código → Tests
- ✅ AC-01, AC-02, AC-03, AC-04: los 4 implementados y verificados con tests que comprueban
  comportamiento real (body, mensajes, flags de cookie), no solo status code. AC-04 en particular
  verifica que el mensaje de error es literalmente idéntico entre "email inexistente" y "password
  incorrecta" (mitigación de enumeración de cuentas).

### F-VER-02 / F-VER-06 — Tareas y tests del spec
- ✅ Bloque 1: 3/3 tests requeridos, presentes y en verde.
- ✅ Bloque 2: 4/4 tests de integración, corridos contra Postgres real.
- ✅ Bloque 3: 7/7 tests requeridos (más 2 extra por la corrección de la condición de carrera).
- ✅ Bloque 4: 7/7 tests requeridos.
- ✅ Bloque 5: 3/3 tests requeridos por el spec (pero el spec subespecificó los tests necesarios
  para cubrir todas las ramas de los componentes — ver F-VER-03).

### F-VER-03 — Cobertura ❌ FAIL
- Branch coverage global: **73.58%** (39/53) — bajo el 80% mínimo.
- Excluyendo stubs sin lógica (`frontend/App.tsx`, `frontend/main.tsx`, `src/server.ts`): **79.59%**
  (39/49) — sigue bajo el 80%.
- Line/statement coverage (85.37%) y function coverage (93.54%) sí superan el mínimo — el bloqueo es
  específicamente branch coverage.
- Ramas sin cubrir:
  - `frontend/components/LoginForm.tsx` (63.63% branch): sin test de happy path (éxito), sin tests
    de las 2 ramas de validación client-side (email inválido, password corta).
  - `frontend/components/RegisterForm.tsx` (72.72% branch): sin tests de las 2 ramas de validación
    client-side.
  - `src/routes/auth-routes.ts` (82.35% branch): rama alternativa de `logAttempt` cuando `email` no
    es string, y la rama `(req.body ?? {})` cuando el body es undefined/no-JSON — ningún test envía
    un body vacío.

### F-VER-04 — Sad paths
- ✅ Todos los endpoints/funciones con input tienen al menos un test de input inválido.

### F-VER-05 — Lint / type checker
- ✅ `tsc --noEmit`: 0 errores. `eslint`: 0 errores.

### W-VER-01/02/03 — Warnings
- ✅ Sin código muerto. `auth-service.ts` con 100% de cobertura (supera el 90% recomendado). Sin
  tests frágiles — el aislamiento del test de rate-limit en su propio archivo es un patrón correcto
  y documentado.

### Mitigaciones del threat model — verificadas en código final
- ✅ Rate limiting (15min/10 intentos/IP), JWT exp 24h, cookie httpOnly/Secure/SameSite=Lax, bcrypt
  costo≥12, sin logging de datos sensibles, fix de la condición de carrera (23505→ConflictError).

### Acción
Corrective loop a CODE: agregar tests que cubran las ramas faltantes en `LoginForm.tsx`,
`RegisterForm.tsx` y `auth-routes.ts` (body vacío/no-JSON). No se corrige código de producción en
esta fase.

## Ronda 2 — 2026-08-19 — PASSED

**Veredicto: PASSED — FAILs: 0 · WARNs: 0 · PASSes: 23**

Corrección aplicada en CODE (commit `11a5524`, solo 3 archivos `*.test.*`, sin cambios de código de
producción — confirmado con `git diff` sobre los últimos 2 commits): 6 tests nuevos (happy path de
`LoginForm`, validación client-side en ambos formularios, `POST /register` sin body).

- **F-VER-03 (antes ❌, ahora ✅):** branch coverage global 88.68% (antes 73.58%), 95.92% en código
  de negocio (antes 79.59%). `LoginForm.tsx` y `RegisterForm.tsx`: 100% branch. `auth-routes.ts`:
  88.23% branch — las 2 sub-ramas restantes (`req.body ?? {}`) son código defensivo inalcanzable en
  la práctica (`express.json()` nunca produce `req.body` undefined), no bloquean.
- **F-VER-01, F-VER-02/06, F-VER-04, F-VER-05:** re-confirmados sin cambios, siguen en verde.
- Suite completa: 33/33 tests, 7/7 suites, contra Postgres real.
- Sin código de producción colado en la corrección.

**Cierre definitivo de VERIFY.** `gates.verify = true`.
