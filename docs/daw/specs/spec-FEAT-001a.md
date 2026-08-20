# Spec FEAT-001a: Autenticación del prestador (registro y login)

| Field | Value |
|-------|-------|
| Ticket | FEAT-001a |
| PRD | docs/daw/prd/prd-FEAT-001a.md |
| Tier | FEATURE |
| Date | 2026-08-19 |
| Spec loops | 0 |

## Summary

Es el primer ticket implementado del proyecto: además de la autenticación en sí, hace el scaffolding
base de backend (Express + TypeScript) y frontend (React + Vite). Un prestador se registra con email
y contraseña (hasheada con bcrypt), y se autentica recibiendo una cookie de sesión `httpOnly` con un
JWT firmado (nunca expuesto en la URL, con expiración de 24h). Capas: `routes → services →
repositories → models`, siguiendo AGENTS.md. Incorpora las mitigaciones del threat model
(`docs/daw/security/threat-FEAT-001a.md`): rate limiting, expiración de JWT, cookie `SameSite=Lax`,
costo de bcrypt ≥ 12, sin logging de datos sensibles.

## Coverage: PRD → blocks

| Requirement | Covered by |
|---|---|
| FR-01 (registro) | Block 3, Block 4, Block 5 |
| FR-02 (login) | Block 3, Block 4, Block 5 |
| NFR-01 (password hasheada) | Strategy: bcrypt costo ≥ 12 en Block 3 |
| NFR-02 (sesión por token, no en URL) | Strategy: JWT en cookie `httpOnly`+`Secure`, nunca en query/URL, Block 4 |
| AC-01 | Block 4 (integración) |
| AC-02 | Block 3 (ConflictError), Block 4 (integración) |
| AC-03 | Block 4 (integración) |
| AC-04 | Block 3 (mensaje genérico), Block 4 (integración) |

## Dependencies between blocks

1 → 2 → 3 → 4 → 5 (secuencial: el scaffolding es base de todo; el modelo de datos es base del
servicio; el servicio es base de las rutas; las rutas son el contrato que consume el frontend).

## Nuevas dependencias (justificación)

| Dependencia | Motivo |
|---|---|
| `express`, `cors`, `cookie-parser` | Servidor HTTP; CORS necesario porque el frontend (Vite, otro puerto en dev) es otro origen; cookies para la sesión. |
| `pg` | Driver de PostgreSQL, sin ORM — mantiene a `repositories/` como única capa que arma SQL, según AGENTS.md. |
| `node-pg-migrate` | Herramienta de migraciones liviana, sin capa de query-building que compita con `repositories/`. |
| `bcrypt` | Hash de contraseñas (NFR-01). |
| `jsonwebtoken` | Firma/verificación de JWT de sesión (NFR-02). |
| `express-rate-limit` | Mitigación de fuerza bruta / credential stuffing (threat model, riesgo HIGH). |
| `dotenv` | Carga de variables de entorno (`JWT_SECRET`, `DATABASE_URL`) — nunca hardcodeadas. |
| `react`, `react-dom`, `vite`, `@vitejs/plugin-react` | Frontend (React 18 del stack); Vite como bundler/dev-server, no está fijado en AGENTS.md, se elige por ser el estándar actual para React con menor configuración. |
| `typescript`, `ts-node-dev` | Desarrollo del backend en TypeScript con reload. |
| `jest`, `ts-jest`, `supertest`, `@testing-library/react` | Test runner del stack (Jest) + integración HTTP (supertest) + tests de componentes React. |
| `eslint`, `prettier` + plugins TS | Linter/formatter del stack. |
| `concurrently` | Correr backend y frontend en un solo `npm run dev`. |

## Block 1 — Scaffolding del proyecto

**Files**
- `package.json` (new) — scripts `dev` (`concurrently` backend+frontend), `test` (`jest`), `build`, `lint`.
- `tsconfig.json` (new) — `"strict": true`.
- `.eslintrc.json` (new) — regla `@typescript-eslint/no-explicit-any: "error"`.
- `.prettierrc` (new)
- `jest.config.js` (new)
- `src/app.ts` (new) — instancia Express, middlewares `cors` (credentials: true, origin desde `CORS_ORIGIN`), `express.json()`, `cookie-parser`, ruta `GET /health`.
- `src/server.ts` (new) — levanta `app` en `PORT` (env, default 3000).
- `.env.example` (new) — `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`.
- `.gitignore` (modified) — agrega `node_modules/`, `dist/`, `coverage/`, `.env`.
- `vite.config.ts` (new) — `root: './frontend'`.
- `frontend/index.html`, `frontend/main.tsx`, `frontend/App.tsx` (new) — stub mínimo que renderiza "TurnoApp".

**Logic**
Bootstrapping puro: no hay lógica de negocio en este bloque. `src/app.ts` expone `GET /health` →
`200 { status: "ok" }` como smoke test de que el server levanta.

**Error handling**
N/A (no hay lógica de negocio todavía). `src/app.ts` sí registra un middleware de manejo de errores
genérico al final de la cadena (mapea excepciones no capturadas a 500, sin exponer el stack en la
respuesta), que los bloques siguientes van a poblar con errores tipados.

**Required tests**
- [ ] `src/app.test.ts` — `GET /health` responde 200 con `{ status: "ok" }`.
- [ ] `npm run lint` no reporta errores sobre el scaffolding generado.
- [ ] Simular un error no controlado en una ruta de prueba → el middleware de errores responde 500 sin exponer el stack en el body (verifica el fallback de errores no tipados).

**Completion criterion**
`npm run dev` levanta el backend (puerto 3000) y el frontend (Vite dev server) juntos; `npm test`
corre y pasa el smoke test; `.gitignore` excluye `node_modules/`, `dist/`, `coverage/` y `.env`.

## Block 2 — Modelo y acceso a datos de `prestador`

**Files**
- `migrations/001_create_prestadores.sql` (new)
- `src/repositories/db-pool.ts` (new) — instancia `Pool` de `pg` con `DATABASE_URL`.
- `src/models/prestador.ts` (new) — `type Prestador = { id: string; email: string; passwordHash: string; createdAt: Date }`.
- `src/repositories/prestador-repository.ts` (new) — `createPrestador(email, passwordHash): Promise<Prestador>`, `findPrestadorByEmail(email): Promise<Prestador | null>`.

**Data model**
Tabla `prestadores`:
- `id` UUID, PK, default `gen_random_uuid()`
- `email` TEXT, `NOT NULL`, `UNIQUE`
- `password_hash` TEXT, `NOT NULL`
- `created_at` TIMESTAMPTZ, `NOT NULL`, default `now()`

Deliberadamente mínima: FEAT-001b la extiende con su propia migración (`business_name`, `rubro`,
`photo_url`) — este ticket no anticipa esas columnas.

**Input validation**
N/A en esta capa — la validación de formato ocurre en el servicio (Block 3) antes de llamar al
repository.

**Error handling**
`createPrestador` deja propagar la violación de constraint `UNIQUE` de Postgres (código `23505`); el
servicio (Block 3) la traduce a `ConflictError`. Ninguna función de este archivo hace `catch` vacío.

**Required tests**
- [ ] `createPrestador` inserta una fila y devuelve el `Prestador` creado (id generado, `createdAt` seteado).
- [ ] `findPrestadorByEmail` devuelve `null` cuando el email no existe.
- [ ] `findPrestadorByEmail` devuelve el `Prestador` cuando existe.
- [ ] insertar dos veces el mismo email lanza el error de constraint único de Postgres (sin capturarlo acá).

**Completion criterion**
La migración corre limpio con `node-pg-migrate up` contra una DB de test; los 4 tests de integración
del repository pasan contra esa DB.

## Block 3 — Servicio de autenticación

**Files**
- `src/models/errors.ts` (new) — `ConflictError`, `UnauthorizedError`, `ValidationError` (extienden `Error`, incluyen `statusCode`).
- `src/services/auth-service.ts` (new) — `registerPrestador(email, password): Promise<{ prestadorId: string; token: string }>`, `authenticatePrestador(email, password): Promise<{ prestadorId: string; token: string }>`.

**Logic**
- `registerPrestador`: valida formato de `email` y longitud mínima de `password` (≥ 8) → `ValidationError` si falla. Busca por email con el repository; si existe → `ConflictError` (AC-02). Hashea con `bcrypt.hash(password, 12)` (NFR-01, costo ≥ 12 por el threat model). Crea el prestador. Firma un JWT (`jsonwebtoken.sign`) con payload `{ prestadorId }` y `exp` de 24h, usando `JWT_SECRET` (env var).
- `authenticatePrestador`: busca por email. Si no existe, o si `bcrypt.compare(password, hash)` falla, lanza **el mismo** `UnauthorizedError` con mensaje genérico en ambos casos (AC-04: no revelar si el email existe). Si coincide, firma un JWT igual que en el registro.

**Error handling**
`ConflictError` (409), `UnauthorizedError` (401, mensaje genérico siempre), `ValidationError` (400).
Ningún catch vacío; cada rama de error construye el tipo correspondiente.

**Required tests**
- [ ] `registerPrestador` con datos válidos crea el prestador y devuelve `token` — valida AC-01.
- [ ] `registerPrestador` con email ya existente lanza `ConflictError` — valida AC-02.
- [ ] `authenticatePrestador` con credenciales correctas devuelve `token` — valida AC-03.
- [ ] `authenticatePrestador` con password incorrecta lanza `UnauthorizedError` con mensaje genérico — valida AC-04.
- [ ] `authenticatePrestador` con email inexistente lanza el **mismo** `UnauthorizedError` (mismo mensaje que password incorrecta) — valida AC-04.
- [ ] Ningún test de este bloque encuentra el password en texto plano ni el hash en el valor de retorno o en logs (verificación de NFR-01).
- [ ] `registerPrestador` con email de formato inválido o password de menos de 8 caracteres lanza `ValidationError` (defensa en profundidad; la ruta en Block 4 ya filtra esto antes, pero el servicio no confía en el llamador).

**Completion criterion**
Los 6 tests unitarios pasan (repository mockeado); ninguna ruta de código de este servicio expone el
password ni el hash fuera de la capa de persistencia.

## Block 4 — Rutas HTTP

**Files**
- `src/routes/auth-routes.ts` (new) — router con `POST /register`, `POST /login`.
- `src/app.ts` (modified) — `app.use('/api/auth', authRoutes)`; agrega `express-rate-limit` (ventana 15 min, máx 10 intentos por IP) aplicado a ambas rutas de este router.

**API contract**

`POST /api/auth/register`
- Request: `{ email: string, password: string }`
- Response `201`: `{ prestadorId: string }` + header `Set-Cookie: session=<jwt>; HttpOnly; Secure; SameSite=Lax; Max-Age=86400`
- Errores: `400` (ValidationError), `409` (ConflictError, AC-02), `429` (rate limit)
- Auth: ninguna (endpoint público)

`POST /api/auth/login`
- Request: `{ email: string, password: string }`
- Response `200`: `{ prestadorId: string }` + mismo `Set-Cookie` que arriba
- Errores: `400` (ValidationError), `401` (UnauthorizedError, mensaje genérico, AC-04), `429` (rate limit)
- Auth: ninguna (endpoint público)

**Input validation**
`email`: string, formato válido (regex simple `^[^\s@]+@[^\s@]+\.[^\s@]+$`), máx 255 caracteres.
`password`: string, longitud entre 8 y 72 caracteres (72 = límite práctico de bcrypt). Esta es la
validación primaria (falla rápido, antes de tocar la DB o el hashing); el `auth-service.ts` del
Block 3 repite la misma validación como defensa en profundidad, no como responsabilidad primaria.
Falla en la ruta → `400` con mensaje indicando el campo inválido.

**Error handling**
Middleware de errores de `src/app.ts` (Block 1, ya probado ahí para el caso no tipado) mapea
`ValidationError→400`, `ConflictError→409`, `UnauthorizedError→401`. Cada intento (exitoso o
fallido) se loguea con `{ timestamp, email, result }` — nunca password ni hash ni el JWT completo.

**Required tests** (supertest)
- [ ] `POST /register` con datos válidos → `201`, body con `prestadorId`, cookie `session` presente con flags `HttpOnly`/`SameSite=Lax` — valida AC-01.
- [ ] `POST /register` con email repetido → `409` con mensaje de email en uso — valida AC-02.
- [ ] `POST /register` con email de formato inválido o password de menos de 8 caracteres → `400` con mensaje indicando el campo inválido.
- [ ] `POST /login` con credenciales válidas → `200`, cookie `session` presente — valida AC-03.
- [ ] `POST /login` con credenciales inválidas → `401` con mensaje genérico — valida AC-04.
- [ ] Más de 10 intentos de login en la ventana desde la misma IP → `429` (mitigación de fuerza bruta).
- [ ] La cookie `session` nunca aparece en la URL de redirección ni en query params de ninguna respuesta (NFR-02).

**Completion criterion**
Los 6 tests de integración pasan; `AC-01` a `AC-04` quedan cubiertos por tests automatizados que
pasan.

## Block 5 — Frontend: formularios de registro y login

**Files**
- `frontend/api/auth-client.ts` (new) — `registerRequest(email, password)`, `loginRequest(email, password)`: `fetch` con `credentials: 'include'` contra `/api/auth/register` y `/api/auth/login`.
- `frontend/components/RegisterForm.tsx` (new)
- `frontend/components/LoginForm.tsx` (new)

**Logic**
Formularios controlados en React. Validación client-side espeja la del servidor (formato de email,
password 8–72 caracteres) para feedback inmediato, pero la validación real es siempre la del
servidor (server-side validation mandatory, `.daw/rules/security.instructions.md`). Al enviar,
llaman a `auth-client.ts`; en éxito muestran un estado de confirmación; en error muestran el mensaje
que devolvió la API (`409`, `401`, `400`). Ninguno de los dos componentes lee ni guarda el token: la
cookie `httpOnly` la maneja el navegador.

**Error handling**
Errores de red o `500` muestran un mensaje genérico ("No se pudo completar la operación, intentá de
nuevo"); errores `400`/`401`/`409` muestran el mensaje específico que devuelve la API.

**Required tests** (React Testing Library)
- [ ] `RegisterForm`: completar y enviar datos válidos llama a `registerRequest` y muestra el estado de éxito.
- [ ] `RegisterForm`: la API devuelve `409` → se muestra el mensaje de email en uso.
- [ ] `LoginForm`: la API devuelve `401` → se muestra el mensaje genérico de credenciales inválidas.

**Completion criterion**
Los 3 tests de componente pasan; ningún componente accede a `document.cookie` ni persiste el token
en `localStorage`/`sessionStorage`.

## Final verification

- `npm test` corre y pasa TODAS las suites (Block 1 a 5: smoke, repository, service, rutas,
  componentes).
- `npm run dev` levanta backend y frontend juntos sin errores.
- AC-01 a AC-04 del PRD, cada uno cubierto por al menos un test automatizado que pasa.
- Ninguna query concatena input de usuario (todas parametrizadas vía `pg`) — verificado también por
  `daw-security-sast`.
- No hay secretos hardcodeados; `.env` está en `.gitignore`; `JWT_SECRET` y `DATABASE_URL` se leen de
  variables de entorno.
- Cookie de sesión: `HttpOnly`, `Secure`, `SameSite=Lax`, `Max-Age` de 24h.
- bcrypt con costo ≥ 12.
- Ningún log contiene password, hash o el JWT completo.
- `npm audit` sin vulnerabilidades Critical/High en las dependencias nuevas.
