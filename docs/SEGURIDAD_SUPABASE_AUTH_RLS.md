# Informe de Seguridad Prioritaria — Supabase Auth y RLS

**Proyecto Supabase**: `debt-slayer` (`vgrlkblhxpzhsgscquuo`)  
**Estado**: Propuesta lista para aprobación explícita (**NO aplicada en producción**)  
**Fecha de auditoría**: Fase 1A.1 (`antigravity/debt-slayer-phase-1a`)

---

## 1. Hallazgo crítico: exposición pública por políticas `*_chicha_personal_access`

Se inspeccionaron en modo solo lectura `pg_policies`, `pg_class`, `information_schema.table_constraints`, `auth.users`, el historial de migraciones y los advisors oficiales de Supabase.

### 1.1 Origen de la vulnerabilidad
La migración `20261202003125_allow_chicha_personal_dashboard` creó **5 políticas permisivas** sobre el rol `{public}` (que incluye tanto a `anon` como a cualquier usuario `authenticated`):

| Tabla | Política vulnerable | Roles | Comando | Predicado `USING` / `WITH CHECK` |
| :--- | :--- | :--- | :--- | :--- |
| `public.profiles` | `profiles_chicha_personal_access` | `{public}` | `ALL` | `id = '11111111-1111-1111-1111-111111111111'::uuid` |
| `public.assets` | `assets_chicha_personal_access` | `{public}` | `ALL` | `user_id = '11111111-1111-1111-1111-111111111111'::uuid` |
| `public.debts` | `debts_chicha_personal_access` | `{public}` | `ALL` | `user_id = '11111111-1111-1111-1111-111111111111'::uuid` |
| `public.physical_stats` | `physical_stats_chicha_personal_access` | `{public}` | `ALL` | `user_id = '11111111-1111-1111-1111-111111111111'::uuid` |
| `public.transactions` | `transactions_chicha_personal_access` | `{public}` | `ALL` | `user_id = '11111111-1111-1111-1111-111111111111'::uuid` |

### 1.2 Por qué es explotable hoy
1. En PostgreSQL, múltiples políticas `PERMISSIVE` se combinan con **OR lógico**. Aunque existen políticas `*_all_own` con `(select auth.uid()) = user_id`, las políticas `*_chicha_personal_access` conceden acceso total sin exigir sesión.
2. `NEXT_PUBLIC_SUPABASE_ANON_KEY` se entrega legítimamente al navegador del cliente. Cualquier tercero que lea el bundle JS público puede consultar, modificar o eliminar todas las filas de `profiles`, `assets`, `debts`, `physical_stats` y `transactions` del UUID fijo `11111111-1111-1111-1111-111111111111` mediante PostgREST.
3. Las políticas legítimas `*_all_own` / `profiles_*_own` también fueron creadas sobre `{public}` en lugar de `TO authenticated`, generando **95 advertencias** `multiple_permissive_policies` en el Performance Advisor de Supabase.
4. Actualmente existen `0` usuarios en `auth.users`, y `public.profiles.id` todavía no tiene clave foránea hacia `auth.users(id)`. Además, las 4 tablas hijas referencian `public.profiles(id)` con `ON UPDATE NO ACTION ON DELETE CASCADE`.

---

## 2. Arquitectura de la solución propuesta (Supabase Auth + RLS estricta)

La solución cumple los 7 requisitos obligatorios:

| Requisito | Cómo se garantiza |
| :--- | :--- |
| **Acceso privado solo para el propietario** | Cuenta única del propietario en Supabase Auth marcada en servidor con `raw_app_meta_data = {"debt_slayer_owner": true}` (campo inmutable por el usuario, nunca `user_metadata`) + **registro público deshabilitado** (`Disable new user signups`). |
| **Sin iniciar sesión repetidamente** | Sesión persistente nativa de Supabase Auth (`persistSession: true`, `autoRefreshToken: true`, refresh token en almacenamiento seguro del navegador). Solo se inicia sesión una vez por dispositivo/navegador. |
| **Preservar perfil y registros actuales** | Migración atómica en una transacción que copia el perfil existente al nuevo `auth.users.id`, reasigna `user_id` en `assets`, `debts`, `physical_stats` y `transactions`, verifica conteo exacto y recién entonces elimina el perfil placeholder `11111111-...` (cero pérdida de datos y cero borrado por `ON DELETE CASCADE`). |
| **Impedir lecturas/escrituras no autenticadas** | 1) `DROP POLICY` de las 5 `*_chicha_personal_access`. 2) `REVOKE ALL ON public.* FROM anon`. 3) Políticas estrictas `TO authenticated`. |
| **Impedir acceso desde otra cuenta** | Cada política valida **dos condiciones simultáneas**: `(select auth.uid()) = id/user_id` **AND** `coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'debt_slayer_owner')::boolean, false) IS TRUE`. Incluso si se reactivara el registro y alguien creara otra cuenta, no podría leer ni insertar ni una sola fila. |
| **Sin identificador fijo para autorizar** | Se elimina toda confianza en `11111111-...` en SQL y en la app autenticada; `auth.uid()` es la única fuente de identidad ([lib/authGuard.ts](../lib/authGuard.ts)). |
| **Sin claves privilegiadas en frontend** | El frontend usa exclusivamente `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (o clave publishable). Nunca se expone `service_role` ni `secret`. |

---

## 3. Validación ejecutada en base de datos PostgreSQL aislada (Fase 1A.2)

Antes de solicitar autorización para tocar producción, la migración exacta [001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) fue ejecutada y verificada en una instancia **PostgreSQL aislada en memoria (`PGlite`)** replicando fielmente el esquema real (`profiles`, `assets`, `debts`, `physical_stats`, `transactions`), las políticas legadas (`*_chicha_personal_access` y `*_own`), los roles `anon` / `authenticated` y `auth.uid()` / `auth.jwt()`:

| Caso validado en PostgreSQL aislado | Resultado |
| :--- | :--- |
| Reproducción previa de la vulnerabilidad (`anon` lee `transactions` bajo `*_chicha_personal_access`) | Confirmado (`9` filas expuestas) |
| Guardia contra ejecución accidental con UUID placeholder (`00000000-...`) | Bloqueado con `RAISE EXCEPTION` + `ROLLBACK` |
| Conservación íntegra de registros y relaciones FK (`profiles`, `assets`, `debts`, `physical_stats`, `transactions`) | `100%` migrados al `OWNER_UID`, `0` filas remanentes en `11111111-...` |
| Eliminación de las 5 políticas vulnerables `*_chicha_personal_access` | `0` políticas vulnerables restantes en `pg_policies` |
| Protección `ON DELETE RESTRICT` en `profiles.id -> auth.users(id)` | Borrado accidental de `auth.users` bloqueado por FK |
| Rechazo de `anon` (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) en las 5 tablas | `20/20` operaciones rechazadas (`permission denied`) |
| Rechazo de otra cuenta `authenticated` (incluyendo intento de spoofing en `user_metadata.debt_slayer_owner = true`) | `0` filas leídas/modificadas/borradas y `5/5` `INSERT` bloqueados por RLS |
| Acceso exclusivo del propietario (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) + `WITH CHECK` anti-reasignación de `user_id` | CRUD propietario OK; reasignación de `user_id` bloqueada por RLS |

---

## 4. Medida de contención inmediata (ante incidente previo a la migración)

Si se necesitara cortar el acceso público de inmediato (en segundos) antes de finalizar el alta en Supabase Auth o el despliegue de Vercel, ejecutar únicamente [supabase/proposals/000_emergency_containment.sql](../supabase/proposals/000_emergency_containment.sql) en Supabase SQL Editor:
- Elimina al instante las 5 políticas `*_chicha_personal_access`.
- Revoca los permisos de tabla del rol `anon`.
- No borra ni altera ningún dato; la app quedará protegida hasta completar la migración `001` y activar `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`.

---

## 5. Procedimiento exacto de publicación segura (coordinación Vercel + Supabase)

> [!IMPORTANT]
> Ninguno de los pasos siguientes fue ejecutado en producción ni se crearon usuarios reales. Requieren aprobación explícita del propietario.

### Paso 1 — Respaldo previo verificable (ventana segura)
1. En Supabase Dashboard (`vgrlkblhxpzhsgscquuo`) → **Database → Backups**, confirmar punto de restauración reciente y exportar copia de seguridad lógica de `profiles`, `assets`, `debts`, `physical_stats`, `transactions`.
2. Registrar conteos actuales de referencia (`1, 0, 0, 1, 9`).

### Paso 2 — Preparar la cuenta única del propietario en Supabase Auth (sin impacto aún)
1. En **Authentication → Users → Add user**, crear la cuenta privada del propietario con contraseña robusta y *Auto Confirm User* activado. Copiar el `<OWNER_AUTH_UID>`.
2. En **Authentication → Providers → Email / Auth Settings**:
   - Desactivar **Allow new users to sign up**.
   - Desactivar **Allow anonymous sign-ins**.
   - Verificar que **Site URL** apunte a `https://debt-slayer-app.vercel.app` y que **Redirect URLs** incluya `https://debt-slayer-app.vercel.app/**` (necesario para recuperación de acceso).
   - Mantener renovación automática de refresh tokens activada para sesión persistente prolongada.

### Paso 3 — Coordinación de despliegue (orden exacto sin lockout ni brecha)
1. **Primero desplegar el código aprobado en Vercel** (aún con `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=false` si se desea validar el bundle, o directamente con `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true` en el entorno **Production** de Vercel — **NO** en Preview, ya que Preview permanece aislada con datos sintéticos).
2. **Inmediatamente después** (ventana < 1 minuto), reemplazar `00000000-0000-0000-0000-000000000000` por `<OWNER_AUTH_UID>` en [001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) y ejecutarlo en Supabase SQL Editor (transacción única atómica `BEGIN ... COMMIT`).
3. Confirmar en el entorno **Production** de Vercel que `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true` está activo y promover/redeploy si se cambió después del paso 1.

### Paso 4 — Verificación posterior al cierre (checklist obligatorio)
1. **Prueba no autenticada (`anon`)**:
   - `curl "$SUPABASE_URL/rest/v1/profiles?select=*" -H "apikey: $ANON_KEY"` → debe fallar con `401`/`403` (`permission denied`) y nunca devolver filas.
2. **Prueba con la cuenta del propietario**:
   - Ingresar una sola vez en `https://debt-slayer-app.vercel.app` → verifica que carguen todos los registros migrados con los mismos conteos previos.
   - **Persistencia y renovación**: recargar la pestaña y reabrir el navegador → debe entrar directo sin pedir contraseña (`persistSession: true`, `autoRefreshToken: true`).
   - **Cierre de sesión**: probar el botón "Cerrar sesión" → vuelve inmediatamente a la pantalla privada `AuthGatePanel` y limpia el estado en memoria.
   - **Recuperación de acceso**: desde `AuthGatePanel`, la opción *"Recuperar contraseña"* envía un enlace seguro vía `supabase.auth.resetPasswordForEmail()` únicamente al email registrado del propietario.
3. **Supabase Advisors**:
   - Ejecutar `get_advisors(security)` y `get_advisors(performance)` → confirmar **0** hallazgos críticos de seguridad y **0** advertencias `multiple_permissive_policies`.

### Paso 5 — Procedimiento de recuperación / Rollback
- Si ocurre cualquier error durante la ejecución SQL, PostgreSQL revierte la transacción automáticamente (`ROLLBACK`) sin modificar datos.
- Si el propietario no pudiera acceder tras migrar por falta de claim refrescado, usar [001_rollback_plan.sql](../supabase/proposals/001_rollback_plan.sql) (re-aplicar `raw_app_meta_data` + `signOut`/`signIn`) o restaurar desde el respaldo del Paso 1. **Nunca reabrir políticas públicas `anon`.**


---

## 7. Actualización V1.2 — Terminal de Acceso Privado de Ciencia Ficción (Validación Exclusiva en Servidor)

En Debt Slayer V1.2 la pantalla de acceso tradicional fue reemplazada por una **terminal privada de ciencia ficción** (`components/SecretAccessTerminal.tsx`) con un único campo enmascarado libre (sin correo, sin nombre de usuario, sin pistas, sin longitud visible ni validación en vivo).

### 7.1 Arquitectura de seguridad real

- **Validación exclusivamente del lado servidor**:
  - `POST /api/auth/terminal` recibe el código exacto ingresado (preservando letras, números, espacios y símbolos sin `.trim()`) y lo valida en el servidor contra Supabase Auth (`signInWithPassword`) usando la variable de entorno **solo servidor** `DEBT_SLAYER_OWNER_EMAIL`.
  - Jamás se expone ningún código, hash, correo ni credencial en el bundle de cliente, en variables `NEXT_PUBLIC_*`, en `localStorage`, en pruebas ni en GitHub.
  - No existe ningún código por defecto embebido en la aplicación.
- **Sesión persistente mediante cookies `HttpOnly` y cero `refreshToken` en cliente**:
  - Al validarse la identidad y confirmar `app_metadata.debt_slayer_owner === true`, el servidor emite cookies `ds_auth_access` y `ds_auth_refresh` con atributos `HttpOnly; SameSite=Lax; Secure` (en producción HTTPS) y `Cache-Control: no-store`.
  - **Protección del `refreshToken`**: ni `POST /api/auth/terminal` ni `GET /api/auth/session` devuelven jamás `refreshToken` en respuestas JSON; vive exclusivamente en cookie `HttpOnly` del servidor.
  - En modo estricto (`NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`), `utils/supabase/client.ts` utiliza el callback nativo `accessToken: async () => ...` de `@supabase/supabase-js`, manteniendo únicamente el JWT de acceso de corta duración en una clausura privada de memoria JS (cero `localStorage`, cero `sessionStorage`), con expiración real decodificada desde `exp`, single-flight y coordinación multi-pestaña (`navigator.locks` + `BroadcastChannel('debt-slayer-auth-sync')`).
  - **Distinción técnica honesta en cierre de sesión (`POST /api/auth/logout`)**: el `refreshToken` queda revocado de inmediato en servidor (`signOut({ scope: 'global' })`), las cookies `HttpOnly` se borran y la app purga de inmediato el JWT y los datos financieros en memoria en todas las pestañas abiertas; el JWT de acceso stateless emitido anteriormente solo expira criptográficamente al cumplirse su claim `exp` (corta duración), pero ya no puede renovarse ni permanece accesible en la aplicación.
- **Protección contra fuerza bruta persistente y fail-closed (Vercel Serverless)**:
  - `lib/serverAuth.ts` exige un backend persistente obligatorio en producción estricta (`NODE_ENV=production` y `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`):
    1. **Opción predeterminada (sin servicios extra)**: tabla privada `public.auth_rate_limits` (creada en `005`, revocada a `PUBLIC`, `anon` y `authenticated`, con RLS habilitada sin políticas públicas) + RPC atómica `ds_auth_rate_limit_consume` (`SELECT ... FOR UPDATE`) invocada exclusivamente desde el servidor vía `SUPABASE_SERVICE_ROLE_KEY`.
    2. **Opción alternativa**: Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`).
  - **Política fail-closed**: si el backend persistente no está configurado o falla en producción estricta, el servidor responde **HTTP `503`** y jamás cae en un `Map` en memoria local (el fallback en memoria queda restringido exclusivamente a desarrollo local y pruebas unitarias).
  - La reserva del intento ocurre **antes** de verificar credenciales contra Supabase Auth (bloqueando ráfagas concurrentes), confía en Vercel solo en cabeceras de infraestructura (`x-vercel-forwarded-for`, `x-real-ip`), hashea cada IP con **HMAC-SHA256** con pepper de servidor, aplica doble cuota (5 intentos/15 min por IP + 25 intentos/15 min global → HTTP `429` con `Retry-After`) y valida `Origin` / `Sec-Fetch-Site` (CSRF → HTTP `403`).
- **Uso efectivo de la sesión autenticada en TODAS las operaciones financieras**:
  - `lib/lifeRpgService.ts` (`getAuthorizedProductionClient()`) exige un JWT vigente en memoria del propietario (`auth.uid()` + `app_metadata.debt_slayer_owner === true`) en cada lectura, escritura y RPC cuando `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`. Si el JWT está por vencer (< 90 s según `exp`), lo renueva vía `GET /api/auth/session` (cookie `HttpOnly`); si la sesión fue revocada, lanza `AuthSessionExpiredError`, limpia la memoria en todas las pestañas y bloquea en la terminal (jamás cae en `anon`).
- **Recuperación segura end-to-end sin exponer identidad**:
  - `POST /api/auth/recovery` (con límite persistente de 2 solicitudes cada 15 min) dispara el enlace de restablecimiento únicamente hacia `DEBT_SLAYER_OWNER_EMAIL` del lado servidor.
  - `POST /api/auth/recovery/complete` valida en servidor que el token de recuperación pertenezca exclusivamente a la cuenta con `app_metadata.debt_slayer_owner === true`, actualiza la clave conservando espacios y revoca las sesiones anteriores.
- **Cobertura RLS total en `001_harden_rls_and_migrate_owner.sql`**:
  - Actualizada para preservar `bank_balance_usd`, `cash_balance_usd`, `bank_balance_ars`, `cash_balance_ars` y `usd_ars_rate` en `profiles`, migrar y proteger las **11 tablas** (`profiles`, `assets`, `debts`, `physical_stats`, `transactions`, `financial_snapshots`, `income_sources`, `user_projects`, `expense_templates`, `custom_habits`, `user_jobs`) y revocar `EXECUTE` de `anon`/`PUBLIC` en todas las RPCs `mvp_*`.

### 7.2 Cómo configurar tu código secreto personal (sin compartir secretos con el agente)

1. En **Supabase Dashboard → Authentication → Providers → Email**, asegurarse de tener **deshabilitado** *Allow new users to sign up* (registros públicos cerrados).
2. En **Supabase Dashboard → Authentication → Users → Add user**, crear tu cuenta privada ingresando:
   - Tu correo personal privado.
   - En el campo **Password**, ingresar directamente tu **código secreto personal** (puede contener letras, números, **espacios** y símbolos; Supabase lo guarda hasheado con bcrypt del lado servidor).
   - Copiar el UUID (`<OWNER_AUTH_UID>`) generado para ese usuario.
3. En **Supabase SQL Editor**, luego de respaldar la base y aplicar `005`, editar `v_owner_id` en `supabase/proposals/001_harden_rls_and_migrate_owner.sql` con `<OWNER_AUTH_UID>` y ejecutarla.
4. En **Vercel → Settings → Environment Variables** (solo en entorno **Production**):
   - Agregar `DEBT_SLAYER_OWNER_EMAIL` (sin prefijo `NEXT_PUBLIC_`, marcada como **Sensitive**) con tu correo privado de Supabase Auth.
   - Agregar `SUPABASE_SERVICE_ROLE_KEY` (sin prefijo `NEXT_PUBLIC_`, marcada como **Sensitive**) desde Supabase → Settings → API para habilitar el rate limiter persistente multi-instancia en `public.auth_rate_limits` (o alternativamente `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`).
   - Cambiar `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH` a `true`.
5. Redesplegar Producción en Vercel. A partir de ese instante:
   - La app abre directamente en la terminal de acceso restringido.
   - Solo tu código secreto personal desbloquea el tablero y habilita las lecturas/escrituras protegidas por RLS.
   - La advertencia temporal de entorno no privado desaparece automáticamente al quedar activa la autenticación estricta.
