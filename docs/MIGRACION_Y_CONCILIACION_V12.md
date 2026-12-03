# Migración y Conciliación de Datos Existentes — Debt Slayer V1.2

Documento operativo para aplicar las mejoras de **Debt Slayer V1.2** preservando el 100% de los datos personales reales ya cargados en producción (`vgrlkblhxpzhsgscquuo`).

---

## 1. Auditoría de producción realizada (solo lectura — respaldo `2026-12-03T04:23:26Z`)

Respaldo completo y recuperable exportado fuera del repositorio (`backup_vgrlkblhxpzhsgscquuo_pre_v12.json`) cubriendo las 10 tablas actuales de `vgrlkblhxpzhsgscquuo`:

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
3. **Crear cuenta privada del propietario en Supabase Auth** (sin compartir contraseñas con ningún agente):
   - Deshabilitar *Allow new users to sign up* en Supabase Auth → Email.
   - Crear el usuario único del propietario en Authentication → Users usando su **código secreto personal** como contraseña (admite espacios, letras, números y símbolos).
   - Copiar el `<OWNER_AUTH_UID>`.
4. **Aplicar `supabase/proposals/001_harden_rls_and_migrate_owner.sql`** (editando `v_owner_id` con `<OWNER_AUTH_UID>`):
   - Migra el perfil (conservando `bank_balance_usd`, `cash_balance_usd`, `bank_balance_ars`, `cash_balance_ars` y `usd_ars_rate`), las 7 deudas, los 2 proyectos, las 8 transacciones y el snapshot al `<OWNER_AUTH_UID>`.
   - Revoca `anon` sobre las **11 tablas** y sobre todas las RPCs `mvp_*`, elimina las políticas vulnerables `*_chicha_personal_access` y activa RLS estricta (`auth.uid()` + `app_metadata.debt_slayer_owner = true`).
5. **Configurar variables en Vercel (solo entorno Production)** y redesplegar tras merge de `main`:
   - `DEBT_SLAYER_OWNER_EMAIL` (solo servidor, **sin** prefijo `NEXT_PUBLIC_`, marcada como Sensitive).
   - `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`.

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
