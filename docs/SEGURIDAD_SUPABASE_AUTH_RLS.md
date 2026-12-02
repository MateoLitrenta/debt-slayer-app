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

## 3. Procedimiento paso a paso para ejecutar tras aprobación explícita

> [!IMPORTANT]
> Ninguno de los pasos siguientes fue ejecutado en producción. Se presentan listos para revisión y aprobación del propietario.

### Fase A — Preparación en Supabase Dashboard (sin impacto en el servicio actual)
1. **Respaldo previo**: Descargar/verificar backup o snapshot manual de las 5 tablas (`profiles`, `assets`, `debts`, `physical_stats`, `transactions`) en Supabase Dashboard.
2. **Crear la cuenta del propietario** en **Authentication → Users → Add user** (email privado del propietario + contraseña fuerte; marcar *Auto Confirm User*). Copiar el `UUID` generado (`<OWNER_AUTH_UID>`).
3. **Deshabilitar registros públicos**: En **Authentication → Providers → Email / Auth Settings**, desactivar *Allow new users to sign up* y *Allow anonymous sign-ins*.
4. **Etiquetar el claim seguro `app_metadata`** (solo desde SQL Editor / servidor, nunca modificable desde el cliente):
   ```sql
   UPDATE auth.users
   SET raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"debt_slayer_owner": true}'::jsonb
   WHERE id = '<OWNER_AUTH_UID>'::uuid;
   ```

### Fase B — Aplicación de la migración atómica de cierre
1. Revisar [supabase/proposals/001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) y reemplazar el marcador `<OWNER_AUTH_UID>` por el UUID real creado en Fase A.
2. Ejecutar la migración (todo corre dentro de una única transacción `BEGIN ... COMMIT` con verificación de conteos; ante cualquier anomalía hace `ROLLBACK` automático).
3. En Vercel (solo para Producción, tras aprobar el PR), activar la variable `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true` y desplegar la rama aprobada.

### Fase C — Verificación posterior al cierre (checklist obligatorio)
1. **Prueba no autenticada (`anon`)**:
   - `curl "$SUPABASE_URL/rest/v1/profiles?select=*" -H "apikey: $ANON_KEY"` → debe devolver `401`/`403` o `[]` vacío sin datos, y `POST/PATCH/DELETE` debe fallar con permiso denegado (`42501`).
2. **Prueba con cuenta no propietaria (en entorno de pruebas)**:
   - Un JWT válido de otro usuario sin `app_metadata.debt_slayer_owner = true` debe obtener `0` filas en `SELECT` y error RLS en `INSERT`/`UPDATE`/`DELETE`.
3. **Prueba con la cuenta del propietario**:
   - Iniciar sesión una vez en Debt Slayer → carga `profiles`, `assets`, `debts`, `physical_stats` y `transactions` existentes con los mismos conteos previos.
   - Recargar navegador / cerrar y abrir pestaña → sesión persistente activa sin pedir credenciales nuevamente.
4. **Supabase Advisors**:
   - Ejecutar `get_advisors(security)` y `get_advisors(performance)` → confirmar **0** hallazgos críticos de seguridad y **0** avisos `multiple_permissive_policies`.

### Fase D — Procedimiento de recuperación / Rollback
En caso de contingencia inesperada durante la ventana de cambio:
- Si falló dentro de la migración SQL, Postgres revierte automáticamente la transacción completa.
- Si falló después de aplicar la migración, el propietario puede ejecutar [supabase/proposals/001_rollback_plan.sql](../supabase/proposals/001_rollback_plan.sql) (sin reabrir acceso público `anon` de forma permanente; solo para restaurar conectividad controlada o revertir la reasignación de UUID desde el respaldo).
