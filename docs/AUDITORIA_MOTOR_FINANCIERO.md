# Auditoría del Motor Financiero — Debt Slayer

**Alcance**: Revisión técnica y contable de [lib/rpgLogic.ts](../lib/rpgLogic.ts) y [components/LifeRpgDashboard.tsx](../components/LifeRpgDashboard.tsx).  
**Regla respetada**: **No se modificó ninguna fórmula financiera existente** en esta fase. Este documento identifica con precisión los riesgos actuales de doble contabilización y propone el modelo contable limpio para aprobación futura.

---

## 1. Fórmula actual implementada

En `computeLifeMetrics(assets, debts, transactions)` ([lib/rpgLogic.ts](../lib/rpgLogic.ts)):

```text
totalAssets    = Σ assets.value_amount
totalDebt      = Σ max(0, debts.total_amount - debts.paid_amount)
totalIncome    = Σ transactions.amount  (donde type ∈ {'income_fixed', 'income_variable', 'extra_income'})
totalExpenses  = Σ transactions.amount  (donde type ∈ {'ant_expense', 'extra_expense'})

availableMoney = totalIncome - totalExpenses
grossPositive  = totalAssets + totalIncome
grossNegative  = totalDebt + totalExpenses
netWorth       = (totalAssets + totalIncome) - (totalDebt + totalExpenses)
```

---

## 2. Riesgos concretos de doble contabilización y distorsión detectados

> [!WARNING]
> **Conclusión de la auditoría**: SÍ existe riesgo real de doble contabilización en el modelo actual porque mezcla **magnitudes de stock** (`assets`, `debts`) con **magnitudes de flujo acumulado** (`totalIncome`, `totalExpenses`) sin descontar la contrapartida de caja en pagos de deuda ni compras de activos.

### Riesgo 1 — Pago de deuda (`debt_attack`) genera doble incremento del Patrimonio neto
- **Qué pasa hoy**: Supongamos que cobrás `US$ 1.000` (`totalIncome += 1.000` → `netWorth += 1.000`) y luego pagás `US$ 350` de tu tarjeta (`debts.paid_amount += 350` → `totalDebt -= 350` → `netWorth += 350`).
- **Resultado actual**: `netWorth` subió **`+US$ 1.350`** y `availableMoney` sigue mostrando **`+US$ 1.000`** aunque ya gastaste `US$ 350` para pagar la tarjeta.
- **Realidad contable**: Pagar una deuda con dinero disponible es **patrimonialmente neutro**: baja tu dinero disponible en `US$ 350` y baja tu deuda en `US$ 350` (`Δ Patrimonio neto = US$ 0`). La mejora real ya ocurrió cuando cobraste el ingreso (`+US$ 1.000`).

### Riesgo 2 — Compra de un activo (`asset_added`) con ingresos ya registrados
- **Qué pasa hoy**: Si cobrás `US$ 1.500` (`totalIncome += 1.500`) y con ese dinero comprás una notebook cargándola en `Activos` (`totalAssets += 1.500`), la fórmula suma ambos (`totalAssets + totalIncome = +US$ 3.000`).
- **Resultado actual**: **Doble conteo de `+US$ 1.500`** en el Patrimonio neto, y `availableMoney` tampoco descuenta los `US$ 1.500` usados.

### Riesgo 3 — Cargo de gasto con tarjeta (`ant_expense` + `debt_increase`)
- **Qué pasa hoy**: Si registrás un gasto cotidiano en `Gastos cotidianos` (`ant_expense`, resta `totalExpenses`) y además lo sumás al saldo de la tarjeta (`debt_increase`, suma `totalDebt`), ese mismo consumo se descuenta **dos veces** del Patrimonio neto.

### Riesgo 4 — Truncamiento en 80 transacciones (`limit(80)` / `slice(0, 80)`)
- **Qué pasa hoy**: `fetchSupabaseDashboard` trae solo las últimas `80` filas de `transactions` (`limit(80)`), y `LifeRpgDashboard` recorta `nextTransactions.slice(0, 80)`.
- **Impacto**: Como `totalIncome`, `totalExpenses`, `availableMoney` y `netWorth` dependen de sumar el array `transactions` en memoria, **a partir del movimiento #81 los ingresos o gastos más antiguos "desaparecen" de la suma**, haciendo que tanto el Patrimonio neto como el Dinero disponible salten artificialmente de forma impredecible.

### Riesgo 5 — Serie histórica en `ProgressionChart` (`grossPositive` / `grossNegative`)
- **Qué pasa hoy**: Las curvas "Activos" y "Deudas" del gráfico trazan `grossPositive` (`Activos + Ingresos`) y `grossNegative` (`Deudas + Gastos`) en vez de stock puro, y los meses previos (`Jul–Nov`) se interpolan sintéticamente desde los valores actuales con factores fijos (`1.28`, `0.8`, etc.) en lugar de snapshots históricos reales.

---

## 3. Diferenciación contable clara (Modelo recomendado para aprobar en Fase 2)

| Concepto | Naturaleza | Definición financiera exacta | Qué incluye / qué NO incluye |
| :--- | :--- | :--- | :--- |
| **Patrimonio neto** (*Net Worth*) | **Stock** (foto en un instante) | `Activos totales − Deudas pendientes` | **Incluye**: dinero líquido en cuentas/efectivo (como un activo más o cuenta de caja), inversiones y bienes valuados, menos el saldo pendiente real de todas las deudas. **NO suma** `totalIncome` ni resta `totalExpenses` aparte (porque el impacto de ingresos/gastos ya vive en el saldo de caja o en la deuda). |
| **Dinero disponible** (*Liquidez / Caja*) | **Stock líquido** (subconjunto de Activos) | `Saldo inicial de caja + Ingresos cobrados − Gastos pagados en efectivo/débito − Pagos de deuda desde caja − Compras de activos desde caja` | Representa exactamente cuánta plata disponible tenés hoy para vivir, ahorrar o pagar deudas. Al pagar `US$ 350` de tarjeta desde caja, **baja `US$ 350`**. |
| **Flujo de dinero** (*Cash Flow del período*) | **Flujo** (acumulado en un mes o período) | `Ingresos del período − Gastos operativos del período` | Mide tu capacidad de ahorro mensual (ej. mes calendario actual). Se reinicia cada mes para medir rendimiento del mes sin acumularse infinitamente ni verse afectado por el límite de 80 filas. |

### Regla de transición segura (cuando apruebes el cambio)
1. Agregar una cuenta explícita de liquidez (`cash_balance` en `profiles` o activo dedicado tipo `Liquidez`) inicializada con tu saldo real actual.
2. En cada acción, aplicar partida doble explícita:
   - **Cobro de ingreso**: `cash_balance += monto` (Patrimonio neto sube `+monto`).
   - **Gasto en efectivo/débito**: `cash_balance -= monto` (Patrimonio neto baja `-monto`).
   - **Gasto con tarjeta**: `debts.total_amount += monto` (NO toca caja; Patrimonio neto baja `-monto` una sola vez).
   - **Pago de deuda desde caja**: `cash_balance -= monto` y `debts.paid_amount += monto` (Patrimonio neto invariable `Δ = 0`, Dinero disponible baja `-monto`).
   - **Compra de activo desde caja** (opcional): `cash_balance -= monto` y `assets += monto` (Patrimonio neto invariable `Δ = 0`).
3. Calcular **Flujo de dinero** exclusivamente sobre el mes calendario actual con una consulta agregada sin corte en 80 filas.

---

## 4. Especificación del futuro motor financiero (Fase 2 — sin cambios aplicados todavía)

Esta especificación resuelve los 6 problemas aprobados para la siguiente fase manteniendo la estabilidad del esquema actual:

1. **Eliminación de la doble contabilización del patrimonio**:
   - Fórmula nueva: `Patrimonio neto = Liquidez (cash_balance) + Activos no líquidos (assets) − Deudas pendientes (debts)`.
   - Se deja de sumar `totalIncome` y restar `totalExpenses` al stock del patrimonio.
2. **Pagos de deuda con descuento real de liquidez**:
   - Modal `PayDebtModal` ofrecerá origen de fondos (`Desde dinero disponible` por defecto / `Ajuste externo sin caja`).
   - Cuando el pago sale de liquidez: `cash_balance -= importe` y `debts.paid_amount += importe` en una operación atómica (`RPC` o transacción).
3. **Compras de activos con descuento real de efectivo**:
   - Al cargar un nuevo activo, se indicará si fue `Comprado con dinero disponible` (descuenta `cash_balance`, `Δ Patrimonio = 0`) o `Bien preexistente / recibido` (no descuenta caja, aumenta patrimonio).
4. **Consumos con tarjeta sin doble contabilización**:
   - `Gastos cotidianos` distinguirá el medio de pago: `Efectivo / Débito` (descuenta `cash_balance`, registra `ant_expense`) vs. `Tarjeta / Crédito` (incrementa la deuda seleccionada, NO descuenta caja).
5. **Eliminación del corte artificial en 80 movimientos**:
   - El historial visual (`MovementLog`) seguirá paginado para agilidad de UI, pero **Flujo de dinero mensual** (`Ingresos del mes`, `Gastos del mes`, `Ahorro neto del mes`) se calculará en base de datos mediante una vista o función agregada `SUM(...)` filtrada por mes calendario actual (`date_trunc('month', now())`), sin límite de 80 filas.
6. **Gráfico histórico con snapshots reales (sin interpolación artificial)**:
   - Se incorporará una tabla `public.financial_snapshots (id, user_id, snapshot_date, total_assets, cash_balance, total_debt, net_worth, created_at)` protegida con las mismas políticas RLS de propietario.
   - Cada evento financiero actualizará el snapshot diario (`UPSERT` por `user_id, snapshot_date`), permitiendo que `ProgressionChart` grafique evolución real día a día / mes a mes en lugar de factores fijos (`1.28`, `0.80`).
