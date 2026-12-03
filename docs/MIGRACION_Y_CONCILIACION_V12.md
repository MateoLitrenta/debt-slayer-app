# Migración y Conciliación de Datos Existentes — Debt Slayer V1.2

Documento operativo para aplicar las mejoras de **Debt Slayer V1.2** preservando el 100% de los datos personales reales ya cargados en producción (`vgrlkblhxpzhsgscquuo`).

---

## 1. Auditoría de producción realizada (solo lectura — respaldo actualizado `2026-12-03T05:03:12Z`)

Respaldo completo y recuperable exportado fuera del repositorio (`backup_vgrlkblhxpzhsgscquuo_pre_005_v12.json`, SHA-256 `4762ea171d617036e6ae2b0a7beb5eddcd074f4a8980969ffa085628f8b9b2d5`) cubriendo las 10 tablas actuales de `vgrlkblhxpzhsgscquuo`, con verificación de restauración y ejecución íntegra de `005` + `001` en PostgreSQL aislado (`PGlite`):

| Tabla | Cantidad de filas | Detalle auditado |
| --- | :---: | --- |
| `profiles` | 1 | `CHICHA`, Nivel 1, **400 XP**, `bank_balance_usd = 0`, `cash_balance_usd = 0`, `usd_ars_rate = NULL`, `net_worth = -19982.43` |
| `debts` | 7 | 5 deudas en `USD` y 2 deudas registradas originalmente en `ARS` (total consolidado `US\$ 21.982,43`) |
| `assets` | 1 | 1 activo cargado por el propietario (`US\$ 2.000`) |
| `user_projects` | 2 | 2 proyectos activos cargados manualmente por el propietario |
| `transactions` | 11 | 7 `debt_initial`, 1 `initial_balance` (`Banco US\$ 0 · Efectivo US\$ 0`), 2 `asset_added` y 1 `asset_removed` |
| `financial_snapshots` | 1 | Snapshot del `2026-12-03` (`liquidity_usd = 0`, `assets_usd = 2000`, `debts_usd = 21982.43`, `net_worth_usd = -19982.43`) |
| `income_sources` / `expense_templates` / `custom_habits` | 0 | Vacías |
| `physical_stats` | 1 | Todos los campos en `NULL` |

### Conclusión sobre los saldos de liquidez existentes (sin interpretación automática)

- El único movimiento de saldo inicial registrado en producción fue `initial_balance` por `US\$ 0` (`Banco US\$ 0 · Efectivo US\$ 0`), por lo que no hubo conversión previa de pesos en `profiles`.
- Igualmente, `005_v12_multicurrency_priority_jobs.sql` **NO convierte ni reinterpreta automáticamente** `bank_balance_usd`/`cash_balance_usd`; únicamente añade `bank_balance_ars DEFAULT NULL` y `cash_balance_ars DEFAULT NULL` para que el propietario concilie y cargue manualmente sus saldos nominales reales en ARS y USD al iniciar sesión.
- **No se ejecuta ninguna migración de limpieza** ni se reinicia CHICHA (se conservan intactos Nivel `1`, `400 XP`, el activo, las 7 deudas, los 2 proyectos y los 11 movimientos).

---

## 2. Orden exacto de aplicación cuando el propietario autorice

> **Importante:** Ninguna de las migraciones (`005` ni `001`) fue ejecutada todavía en producción.

1. **Respaldo verificable previo**: Exportar snapshot JSON/SQL de las 10 tablas actuales de `vgrlkblhxpzhsgscquuo` antes de cualquier cambio.
2. **Aplicar `supabase/proposals/005_v12_multicurrency_priority_jobs.sql`**:
   - Agrega `debts.priority_order` y asigna posiciones determinísticas `1..7` según `created_at ASC` a las 7 deudas reales existentes (sin alterar montos).
   - Agrega `profiles.bank_balance_ars` (`NULL`), `profiles.cash_balance_ars` (`NULL`) y `financial_snapshots.liquidity_ars` (`0`).
   - Crea `public.user_jobs` con RLS estricta exclusiva para el propietario autenticado (**sin políticas `anon`**) y agrega `transactions.job_id` (`ON DELETE SET NULL`).
   - Crea las RPCs atómicas e idempotentes v2 (`SECURITY INVOKER`) con ejecución exclusiva para `authenticated`.
3. **Usuario privado del propietario ya verificado en Supabase Auth**:
   - `OWNER_AUTH_UID`: `e144f7c7-b292-4579-9afb-7c8a633ba44a` (único usuario en `auth.users`, `email_confirmed_at` confirmado).
   - Confirmar en Supabase Dashboard → Authentication que estén deshabilitados *Allow new users to sign up* y *Allow anonymous sign-ins*, activada *Leaked Password Protection*, y configurados `Site URL` = `https://debt-slayer-app.vercel.app` y `Redirect URLs` = `https://debt-slayer-app.vercel.app/**`.
4. **Configurar variables en Vercel (EXCLUSIVAMENTE entorno Production — antes de ejecutar `001` y hacer merge)**:
   - `DEBT_SLAYER_OWNER_EMAIL` (solo servidor, **sin** prefijo `NEXT_PUBLIC_`, marcada como **Sensitive**).
   - `SUPABASE_SERVICE_ROLE_KEY` (solo servidor, **sin** prefijo `NEXT_PUBLIC_`, marcada como **Sensitive**; obligatoria para el rate limiter persistente fail-closed).
   - `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`.
5. **Aplicar `supabase/proposals/001_harden_rls_and_migrate_owner.sql`** (ya configurada con `e144f7c7-b292-4579-9afb-7c8a633ba44a` y validada sin modificaciones en `PGlite`):
   - Migra el perfil (conservando `bank_balance_usd`, `cash_balance_usd`, `bank_balance_ars`, `cash_balance_ars`, `usd_ars_rate` y `400 XP`), las 7 deudas, el activo, los 2 proyectos, las 11 transacciones, el snapshot y `physical_stats` al `OWNER_AUTH_UID`.
   - Revoca `anon` sobre las **11 tablas** financieras, `auth_rate_limits` y todas las RPCs `mvp_*`, elimina las políticas vulnerables `*_chicha_personal_access` y activa RLS estricta (`auth.uid()` + `app_metadata.debt_slayer_owner = true`).
6. **Merge de `antigravity/debt-slayer-v1.2` a `main`** y verificación en vivo en `https://debt-slayer-app.vercel.app/`.

---

## 3. Procedimiento de conciliación manual post-migración

Una vez publicada V1.2 y habilitada tu sesión privada:

1. **Verificar liquidez inicial independiente**:
   - Abrí el botón **Saldos** (`Saldos disponibles y cotización`).
   - Confirmá o ajustá tus saldos nominales reales en **Banco ARS**, **Efectivo ARS**, **Banco USD** y **Efectivo USD**.
   - Cargá tu **Cotización manual USD/ARS** si querés ver el equivalente consolidado en USD y el patrimonio neto consolidado (si no la cargás, tus saldos ARS y USD se muestran igual por separado y el consolidado indica *Pendiente de cotización*).
2. **Ordenar prioridad de las 7 deudas existentes**:
   - Arrastrá las tarjetas o usá las flechas ↑/↓ para dejar en **#1** la deuda que querés cancelar primero. El reordenamiento no afecta saldos, patrimonio ni experiencia.
3. **Conciliación de deudas registradas en ARS**:
   - Las 2 deudas registradas originalmente en ARS conservan exactamente su `original_amount` y su `total_amount` en USD intactos. Al registrar un pago desde tu cuenta en pesos (`Banco ARS` o `Efectivo ARS`), la app te pedirá confirmar explícitamente la cotización y el monto nominal en ARS a descontar.
4. **Cargar Trabajos actuales**:
   - La sección **Trabajos actuales** (ubicada antes de **Proyectos**) arranca vacía. Cargá tus empleos actuales; guardar un trabajo no genera cobros hasta que pulses **Registrar cobro** y confirmes la operación.
