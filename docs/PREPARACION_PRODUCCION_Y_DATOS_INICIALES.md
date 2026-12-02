# Guía de Publicación Segura y Carga de Datos Iniciales Reales

**Proyecto**: Debt Slayer (`vgrlkblhxpzhsgscquuo` / `debt-slayer-app`)  
**Rama lista para revisión**: `antigravity/debt-slayer-prod-ready` (construida sobre el commit visualmente aprobado `77a04e85b9152260e190602ff122c6a304a16309`)  
**Estado**: Ninguna operación remota ni destructiva ha sido ejecutada todavía.

---

## 1. Inventario exacto de registros de demostración actuales en producción

Auditado en modo solo lectura sobre `vgrlkblhxpzhsgscquuo`:

| Tabla | Cantidad | Clasificación | Detalle exacto |
| :--- | :---: | :--- | :--- |
| `profiles` | 1 | Seed inicial | `id = 11111111-...`, `username = 'Chicha'`, `level = 1`, `xp = 250`, `net_worth = -6445` (valor desactualizado tras borrar activos demo). |
| `assets` | 0 | Limpia | Sin registros. |
| `debts` | 0 | Limpia | Sin registros. |
| `physical_stats` | 1 | Seed inicial | `weight_kg = 82.4`, `target_weight_kg = 76`, `sportclub_sessions_week = 3` (`2026-12-01 23:49:28 UTC`). |
| `transactions` | 9 | **9/9 de demostración** | 4 filas seed del `2026-12-01 23:49:28 UTC` (`SportClub`, `Visa`, `Gasto hormiga`, `Freelance`) + 5 filas `asset_removed` del `2026-12-02 00:39:12–14 UTC` generadas al eliminar los 5 activos demo. |

---

## 2. Cómo configurar tu cuenta privada SIN compartir contraseñas con el agente

1. Ingresá vos directamente a **Supabase Dashboard** → proyecto `debt-slayer` (`https://supabase.com/dashboard/project/vgrlkblhxpzhsgscquuo/auth/users`).
2. Hacé clic en **Add user → Create new user**:
   - Cargá tu email personal y elegí una contraseña robusta (guardala en tu gestor de contraseñas; **nunca la pegues en el chat**).
   - Activá **Auto Confirm User**.
3. Copiá únicamente el **User UID** (UUID público interno de tu usuario, ej. `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`) — **no hace falta compartir contraseña ni tokens**.
4. En **Authentication → Providers → Email** y **Authentication → Settings**:
   - Desactivá **Allow new users to sign up**.
   - Desactivá **Allow anonymous sign-ins**.
   - Verificá **Site URL** = `https://debt-slayer-app.vercel.app` y **Redirect URLs** = `https://debt-slayer-app.vercel.app/**`.

---

## 3. Operaciones exactas que requieren tu autorización (orden coordinado)

Para garantizar **cero ventana insegura** y **cero pérdida de datos**:

### Operación 1 — Respaldo verificable previo (antes de cualquier SQL)
- En Supabase Dashboard → **Database → Backups**, verificá el último backup automático (y/o exportá un volcado JSON/SQL de las 5 tablas desde SQL Editor como copia local descargada).

### Operación 2 — Cierre de vulnerabilidad + migración de esquema MVP (requiere tu `<OWNER_AUTH_UID>` y autorización explícita)
1. Ejecutar [supabase/proposals/001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) reemplazando `00000000-0000-0000-0000-000000000000` por tu `<OWNER_AUTH_UID>`.
   - Migra el perfil y todas sus relaciones al nuevo UID, elimina las 5 políticas vulnerables `*_chicha_personal_access`, revoca `anon`, exige `auth.uid()` + `app_metadata.debt_slayer_owner = true` y agrega `ON DELETE RESTRICT`.
2. Ejecutar [supabase/proposals/002_financial_engine_mvp.sql](../supabase/proposals/002_financial_engine_mvp.sql).
   - Agrega `bank_balance_usd`, `cash_balance_usd`, `usd_ars_rate`, soporte `USD`/`ARS`, `debt_category` y crea `public.financial_snapshots` con RLS estricta de propietario.
3. *(Opcional — solo si querés arrancar el historial en limpio)* Ejecutar [supabase/proposals/003_optional_clean_demo_transactions.sql](../supabase/proposals/003_optional_clean_demo_transactions.sql) que borra exclusivamente los 9 UUIDs demo auditados.

### Operación 3 — Publicación coordinada en Vercel + Merge a `main`
1. En **Vercel → Settings → Environment Variables** (solo para el entorno **Production**, NO para Preview):
   - Agregar `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH = true`.
2. Hacer merge del PR de `antigravity/debt-slayer-prod-ready` a `main` para disparar el despliegue de producción con autenticación obligatoria y motor contable MVP.
3. Verificar inmediatamente:
   - Consulta `anon` a `/rest/v1/profiles` devuelve error de permisos (`401`/`403`).
   - Al entrar a `https://debt-slayer-app.vercel.app/`, aparece la pantalla privada **Acceso privado · Debt Slayer**; iniciás sesión una sola vez y la sesión queda persistente.

### Garantía de Rollback seguro
- El plan [supabase/proposals/001_rollback_plan.sql](../supabase/proposals/001_rollback_plan.sql) **NUNCA vuelve a crear `*_chicha_personal_access` ni otorga permisos a `anon`** (validado por prueba automatizada). Cualquier contingencia se resuelve reparando el claim `app_metadata` o restaurando desde el backup del Paso 1.

---

## 4. Cómo cargar tu situación económica real sin doble contabilización

Una vez que inicies sesión en producción (con tu cuenta privada activa):

1. **Cotización, Banco y Efectivo iniciales**: Tocá **Saldos** en la barra superior (o **Ajustar** en *Dinero disponible*) → cargá tus saldos bancarios/billeteras y tu efectivo en USD y/o ARS → **Guardar saldos iniciales**.
   - Se registra como `initial_balance`: actualiza **Dinero disponible** y **Patrimonio neto**, y **NO** se suma como ingreso del mes.
2. **Activos preexistentes (en USD o ARS)**: Tocá **Agregar activo** → elegí moneda `USD` o `ARS` y origen **`Preexistente`** → suma a tus Activos y Patrimonio neto sin descontar tu caja.
   - Si en el futuro comprás un bien con dinero de tu caja, elegí **`Desde Banco`** o **`Desde Efectivo`** (descuenta caja y suma activo: `Δ Patrimonio neto = US$ 0`).
3. **Deudas personales y de tarjetas existentes**: Tocá **Nueva deuda** → elegí tipo (`Tarjeta`, `Personal` o `Préstamo`), moneda (`USD` o `ARS`) y dejá marcada la casilla **`Es una deuda preexistente`** → resta del Patrimonio neto sin distorsionar gastos del mes.
4. **Día a día (ingresos, gastos y pagos reales)**:
   - **Ingreso nuevo**: elegí si entra en `Banco` o `Efectivo` → sube liquidez, patrimonio y flujo del mes.
   - **Gasto cotidiano**: si pagás con débito/transferencia/efectivo elegí `Banco` o `Efectivo`; si pagás con tarjeta elegí **`Tarjeta`** y la tarjeta correspondiente (sube el saldo de la tarjeta **sin descontar tu caja**, cero doble conteo).
   - **Pago de deuda**: al tocar **Pagar deuda**, elegí **`Desde Banco`** o **`Desde Efectivo`** → descuenta liquidez y baja deuda simultáneamente (`Δ Patrimonio neto = US$ 0`), premiando igualmente con experiencia RPG.
