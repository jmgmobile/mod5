# SAST FEAT-001a: Autenticación del prestador (registro y login)

| Field | Value |
|-------|-------|
| Ticket | FEAT-001a |
| Date | 2026-08-19 |
| Scope | src/, frontend/, migrations/, package.json |

## Secretos hardcodeados (F-SAST-01, Critical)
✅ Sin coincidencias de patrones de password/secret/api-key/token con valores literales en código.
✅ `.env` está en `.gitignore` (línea 16); `.env.example` solo tiene placeholders.

## Inyección (F-SAST-02 SQL, F-SAST-03 comandos, F-SAST-05 path traversal)
✅ Las dos queries de `src/repositories/prestador-repository.ts` usan placeholders parametrizados
(`$1`, `$2`), sin concatenación de input de usuario.
✅ Sin `eval()`, `child_process`, `exec()` en el código del ticket.
✅ Sin input de usuario usado en paths de filesystem.

## XSS (F-SAST-06, High)
✅ Sin `dangerouslySetInnerHTML` ni `innerHTML` en `frontend/`. React escapa por defecto.

## Funciones inseguras / crypto débil (F-SAST-04, F-SAST-08, F-SAST-17)
✅ Sin `eval`/deserialización insegura.
✅ Hash de contraseña con `bcrypt` (costo 12) — no hay uso de MD5/SHA1 para contraseñas.

## Resto de categorías obligatorias
- F-SAST-07 (SSRF): sin llamadas salientes a URLs derivadas de input de usuario. ✅
- F-SAST-09 (debug en producción): sin flags de debug hardcodeados. ✅
- F-SAST-10 (logging de datos sensibles): `logAttempt` en `auth-routes.ts` solo emite
  `{timestamp, email, result}` — cero apariciones de password/hash/token en cualquier
  `console.log`/`console.error` del código del ticket. ✅
- F-SAST-11 (upload sin restricción): no hay endpoints de upload en este ticket. ✅ (N/A)
- F-SAST-12 (CSRF): mitigado por `SameSite=Lax` en la cookie de sesión (decisión ya tomada y
  auditada en el threat model del Bloque 4). ✅
- F-SAST-14 (validación de input incompleta): email/password validados tanto en la ruta (primario)
  como en el servicio (defensa en profundidad). ✅
- F-SAST-15 (manejo de errores que filtra internals): el middleware de errores de `src/app.ts` solo
  expone `.message` de errores tipados con `statusCode`; el fallback a 500 no expone stack ni mensaje
  interno. ✅

## Dependencias (F-SAST-13/16)

`npm audit` inicial (antes de la corrección): **6 vulnerabilidades — 1 Critical, 4 High, 1 Moderate**:

| Paquete | Severidad | Vía | Uso |
|---|---|---|---|
| `tar` | 🔴 Critical | `@mapbox/node-pre-gyp` ← `bcrypt@5.1.1` | Runtime (prod) |
| `@mapbox/node-pre-gyp` | 🟠 High | `bcrypt@5.1.1` | Runtime (prod) |
| `glob` | 🟠 High | `node-pg-migrate@7.9.1` | Dev/build |
| `node-pg-migrate` | 🟠 High | (directa, vía `glob`) | Dev/build |
| `vite` | 🟠 High | `server.fs.deny` bypass (GHSA-fx2h-pf6j-xcff) | Dev-server |
| `esbuild` | 🟡 Moderate | `vite@5.4.21` | Dev-server |

Critical y High no son suprimibles — se corrigieron todos, sin `--force` ni saltos de major que
rompieran compatibilidad, salvo `node-pg-migrate` (major bump necesario, verificado):

- **`bcrypt` `5.1.1` → `6.0.0`**: elimina por completo la cadena `@mapbox/node-pre-gyp`/`tar`
  (usa `node-gyp-build` en su lugar). Resuelve el Critical y uno de los High. Verificado:
  `tsc --noEmit` limpio, los 27 tests de la suite completa (incluyendo los que ejercitan
  `bcrypt.hash`/`bcrypt.compare`) siguen en verde.
- **`node-pg-migrate` `7.9.1` → `9.0.0`** (major, `glob` interno pasa a `~13.0.0`): resuelve el
  `glob` High. Es una dependencia de build-time (corre las migraciones), no de runtime. Verificado
  corriendo `node-pg-migrate up` contra una DB descartable: la migración `001_create_prestadores.sql`
  corre idéntica, sin cambios de formato necesarios.
- **`vite` `5.4.21` → `6.4.3`** (dentro del mismo major 6, sin breaking changes — NO se saltó a
  vite 8, que hubiera forzado una cadena de dependencias de Babel en prerelease): resuelve el High
  (`server.fs.deny` bypass) y el Moderate de `esbuild` de una vez. Verificado: `npm run dev:frontend`
  levanta el dev server de Vite sin errores, sirve `frontend/index.html`.

**`npm audit` final: 0 vulnerabilidades** (confirmado dos veces, con y sin `--omit=dev`).

## Suppressions
Ninguna — todo se corrigió, no se suprimió nada.

## Verificación post-fix
- `npx tsc -p tsconfig.json --noEmit` → 0 errores
- `npx eslint . --ext .ts,.tsx` → 0 errores
- `npm test` (suite completa, 7 suites) → 27/27 passed
- `npm run dev:backend` → levanta, `GET /health` → 200
- `npm run dev:frontend` → levanta, sirve `index.html`
- `npm audit` → 0 vulnerabilidades

---
Total: 21 clean, 0 vulnerabilities (0 critical, 0 high) tras la corrección de dependencias
Report: docs/daw/security/sast-FEAT-001a.md
