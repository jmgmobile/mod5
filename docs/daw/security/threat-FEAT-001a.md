# Threat Model FEAT-001a: Autenticación del prestador (registro y login)

| Field | Value |
|-------|-------|
| Ticket | FEAT-001a |
| Date | 2026-08-19 |
| Based on | STRIDE (Microsoft), OWASP Threat Modeling Cheat Sheet, OWASP ASVS, ISO 27001 §6.1 |

## Componentes y superficies de ataque

1. `POST /api/auth/register` — acepta input anónimo (email, password). Superficie de inyección,
   enumeración de cuentas, DoS por costo de hashing.
2. `POST /api/auth/login` — superficie de bypass de autenticación, fuerza bruta / credential
   stuffing.
3. Almacenamiento de contraseña (`prestadores.password_hash`, bcrypt) — superficie de fuga de datos
   si la DB se compromete.
4. Token de sesión JWT (cookie `httpOnly`+`Secure`) — superficie de spoofing/tampering de sesión,
   CSRF sobre endpoints autenticados futuros (FEAT-001b).
5. `src/repositories/prestador-repository.ts` (acceso a PostgreSQL vía `pg`) — superficie de
   inyección SQL si no se parametriza.
6. Nuevas dependencias (`bcrypt`, `jsonwebtoken`, `pg`, `node-pg-migrate`) — superficie de cadena de
   suministro.
7. `frontend/components/RegisterForm.tsx` / `LoginForm.tsx` — superficie de XSS si se escapa mal el
   output (React escapa por defecto; no se usa `dangerouslySetInnerHTML`).

## Trust boundaries (F-TM-02)

- **Cliente (navegador, no confiable) → API Express (confiable)**: todo input se valida server-side
  (FR-01/FR-02, NFR server-side validation).
- **API Express (confiable) → PostgreSQL (almacén de datos confiable)**: solo vía queries
  parametrizadas en `repositories/`.
- **API Express → variables de entorno (`JWT_SECRET`, credenciales de DB)**: boundary de
  configuración; nunca hardcodeado, nunca en el repo (`.env` en `.gitignore`, ya cubierto en Bloque
  1).
- **Cookie de sesión (cliente) → API Express**: boundary de sesión; el servidor es la única fuente de
  verdad, el cliente no puede leer ni modificar el JWT (`httpOnly`).

## Clasificación de datos sensibles (F-TM-05)

| Dato | Clasificación |
|---|---|
| Email del prestador | PII |
| Contraseña (en tránsito) / hash (en reposo) | Credenciales |
| Token de sesión (JWT) | Credenciales / sesión |

**Cifrado (F-TM-07):**
- En tránsito: TLS terminado en el borde de infraestructura (fuera del alcance del código de este
  ticket; se documenta como requisito de despliegue, no implementado aquí).
- En reposo — contraseña: **hash con bcrypt** (costo ≥ 12), no cifrado reversible — es el control
  correcto para credenciales (nunca se necesita recuperar el valor original).
- En reposo — email: no se cifra a nivel de columna (se necesita para búsquedas de login); protegido
  por control de acceso a la DB e infraestructura. Ver riesgo aceptado más abajo.
- Token JWT: firmado (no cifrado) — el payload no debe contener datos sensibles, solo `prestadorId` y
  `exp`.

## Análisis STRIDE por componente

### `POST /api/auth/register` y `POST /api/auth/login`

| STRIDE | Riesgo | Likelihood | Impact | Mitigación |
|---|---|---|---|---|
| Spoofing | Fuerza bruta / credential stuffing en login | Medium-High | High | 🟠 Rate limiting por IP+email (`express-rate-limit`) en ambos endpoints — **nueva dependencia, ver nota abajo**. |
| Tampering | Modificación del body en tránsito | Low (mitigado por TLS de infraestructura) | High | TLS a nivel de despliegue; validación server-side de cada campo. |
| Repudiation | El prestador niega haberse registrado/logueado | Medium | Low | Loguear eventos de auth (timestamp, email, resultado) **sin loguear el password ni el hash** (evita F-SAST-10). |
| Information Disclosure | "email ya está en uso" (AC-02) revela si un email está registrado | High | Low | 🟡 **Riesgo aceptado** — ver sección siguiente, es un requisito explícito del PRD (AC-02). |
| Denial of Service | Saturar el endpoint agotando CPU de bcrypt | Medium | Medium | 🟠 Mismo rate limiting que arriba cubre este vector. |
| Elevation of Privilege | N/A en este ticket (no hay roles todavía) | — | — | — |

### Token de sesión (JWT en cookie httpOnly)

| STRIDE | Riesgo | Likelihood | Impact | Mitigación |
|---|---|---|---|---|
| Spoofing | Token falsificado | Low | Critical | Firma HS256 con secreto ≥256 bits en `JWT_SECRET` (env var, nunca hardcodeado). |
| Tampering | Payload alterado | Low | Critical | Verificación de firma en cada request; falla cierra el acceso (fail securely). |
| Information Disclosure | Payload legible (JWT no cifra, solo firma) | Medium | Low | Payload mínimo: solo `prestadorId` y `exp`, nunca el hash ni el email. |
| DoS | N/A directo | — | — | — |
| Elevation of Privilege | Token sin expiración → válido para siempre si se roba | Medium | High | 🟠 `exp` de 24h, verificado server-side en cada request — **no estaba explícito en el PRD, se agrega como control de seguridad necesario**. |
| (adicional) CSRF | Cookie de sesión usada por endpoints autenticados futuros (FEAT-001b) sin protección CSRF | Medium | High | 🟠 Cookie con `SameSite=Lax` desde este ticket; FEAT-001b deberá agregar protección CSRF explícita en sus endpoints mutables. |

### Repository / base de datos

| STRIDE | Riesgo | Likelihood | Impact | Mitigación |
|---|---|---|---|---|
| Tampering / Info Disclosure | Inyección SQL vía `email`/`password` no parametrizados | Low (si se sigue la convención) | Critical | 🔴 **Obligatorio**: queries parametrizadas (`$1`, `$2`) en `pg`, nunca concatenación — validado también por `daw-security-sast` en CODE. |

### Dependencias nuevas

| STRIDE | Riesgo | Likelihood | Impact | Mitigación |
|---|---|---|---|---|
| (cadena de suministro) | Vulnerabilidad conocida en `bcrypt`/`jsonwebtoken`/`pg`/`node-pg-migrate` | Low | Medium | `npm audit` antes de mergear, lockfile commiteado (ya en el plan). |

## Riesgos y mitigaciones — resumen

- 🔴 CRITICAL: Inyección SQL — Mitigación: queries parametrizadas, obligatorio (Bloque 2/3, validado en SAST).
- 🟠 HIGH: Fuerza bruta / credential stuffing — Mitigación: rate limiting (`express-rate-limit`) en Bloque 4.
- 🟠 HIGH: Token sin expiración — Mitigación: `exp` de 24h + verificación server-side, en Bloque 3.
- 🟠 HIGH: CSRF sobre sesión por cookie (impacto diferido a FEAT-001b) — Mitigación: `SameSite=Lax` desde ya; protección CSRF explícita queda documentada como requisito de FEAT-001b.
- 🟡 MEDIUM: Fuga de secreto JWT — Mitigación: env var + `.gitignore` (ya cubierto).
- 🟡 MEDIUM: Vulnerabilidades en dependencias nuevas — Mitigación: `npm audit`, lockfile commiteado.
- 🟢 LOW (riesgo aceptado): Enumeración de cuentas vía AC-02 — ver aceptación formal abajo.

## Riesgo aceptado (F-TM-04)

| Campo | Valor |
|---|---|
| Riesgo | El mensaje "el email ya está en uso" (AC-02 del PRD) permite a un atacante enumerar qué emails están registrados como prestador. |
| Quién lo acepta | Julio Garnica (product owner del ticket) — confirmado explícitamente en esta conversación (2026-08-19). |
| Justificación | Es un requisito funcional explícito y ya validado del PRD (AC-02); UX de registro estándar. El impacto de la enumeración es bajo: solo confirma existencia de una cuenta, no credenciales ni datos del negocio. |
| Condición de revisión | Revisar si en producción se detecta abuso (scraping masivo de emails) o si el negocio necesita cumplir un estándar de compliance más estricto (ej. lista de clientes B2B sensible); en ese caso, mover a un mensaje genérico + verificación por email. |

## Mitigaciones a incorporar en el spec

1. Queries parametrizadas en el repository (obligatorio, sin excepción).
2. `express-rate-limit` en `src/routes/auth-routes.ts` (nueva dependencia, a justificar en el spec).
3. JWT con `exp` de 24h, verificado en cada request.
4. Cookie de sesión con `httpOnly`, `Secure`, `SameSite=Lax`.
5. bcrypt con costo ≥ 12.
6. Logging de eventos de auth sin loguear password/hash/token.
7. `npm audit` como parte del checklist de CODE antes de cerrar el bloque de dependencias.

---
Risks: C:1 (mitigado, obligatorio) H:3 (mitigados) M:2 (mitigados) L:1 (riesgo aceptado y confirmado por el usuario)
