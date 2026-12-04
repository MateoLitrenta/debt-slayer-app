# Roadmap Oficial — Debt Slayer MICRO + MACRO

Hoja de ruta evolutiva para convertir **Debt Slayer** en un sistema integral de finanzas personales diarias (**MICRO**) y un videojuego de evolución real de vida, patrimonio y carrera (**MACRO**), operando siempre sobre un **único motor financiero** y una **única fuente de datos persistida en Supabase**.

---

## 1. Principios y reglas contables fundamentales (invariantes de todas las versiones)

1. **Un solo motor financiero y cero doble carga**: todo movimiento registrado desde MICRO, MACRO o el botón global `Registrar (+)` impacta de forma atómica e idempotente (`client_tx_id`) en la misma base de datos. Jamás existirán dos sistemas contables paralelos.
2. **Patrimonio neto sin doble conteo**:
   `Patrimonio neto = Liquidez consolidada + Activos (+ Ahorros/Inversiones a partir de V1.6) − Deudas pendientes`.
   La liquidez registrada en MICRO se contabiliza una sola vez al consolidar MACRO.
3. **Independencia nominal multimoneda (ARS y USD)**:
   - Los saldos en ARS y en USD son independientes y jamás se convierten forzadamente ni se alteran al cambiar la cotización manual.
   - El equivalente consolidado en USD es exclusivamente informativo y se muestra como *Pendiente de cotización* cuando hay saldo ARS sin tipo de cambio registrado.
4. **Distinción estricta entre `NULL` (*Sin registrar*) y `0`**: ningún campo vacío se completa con ceros ni estimaciones ficticias.
5. **Partida doble en operaciones patrimoniales**:
   - Pagar una deuda desde liquidez descuenta caja y reduce deuda (`Δ Patrimonio neto = 0`).
   - Comprar un activo desde liquidez descuenta caja y suma activo (`Δ Patrimonio neto = 0`).
   - Un gasto con tarjeta suma deuda de tarjeta sin descontar efectivo (evita doble contabilización).
   - Transferencias entre cuentas propias (V1.4) serán neutras en ingresos, gastos y patrimonio (`Δ Patrimonio neto = 0`).
6. **Separación entre proyectos personales, negocios y finanzas personales**:
   - Los proyectos personales existentes no se convierten automáticamente en empresas ni reciben valuaciones ficticias.
   - A partir de V1.7, la facturación, costos y caja de un negocio estarán estrictamente separados de los ingresos personales del propietario (solo los retiros o dividendos efectivamente acreditados impactan finanzas personales).
7. **Seguridad y privacidad primero**: RLS estricta con `auth.uid()` y `app_metadata.debt_slayer_owner = true`, cookies `HttpOnly`, rate limiter persistente fail-closed, cero secretos en cliente y aislamiento total en Preview/Sandbox.

---

## 2. Etapas del Roadmap y dependencias

| Versión | Nombre | Dimensión principal | Alcance clave | Dependencias previas |
| :--- | :--- | :--- | :--- | :--- |
| **V1.3** *(actual)* | **Arquitectura Micro + Macro y Registro Centralizado** | MICRO + MACRO | Navegación principal (`Inicio`, `Finanzas`, `Registrar (+)`, `Mi mundo`), rutas persistentes (`/`, `/finanzas`, `/mi-mundo`) sobre shell autenticado único, separación clara de vistas, filtros de visualización en Movimientos y menú global `Registrar (+)`. Sin cambios de esquema ni alteración de fórmulas. | V1.2 publicada con RLS estricta y liquidez ARS/USD. |
| **V1.4** | **Cuentas Personalizadas, Categorías, Transferencias y Conciliación** | MICRO | Catálogo de múltiples cuentas bancarias, billeteras virtuales y efectivo por moneda; categorías de ingresos/gastos; transferencias internas neutras (`Δ Patrimonio = 0`); edición segura y conciliación de saldos/movimientos con trazabilidad contable. | V1.3 (pantalla Finanzas dedicada y motor único modular). Requiere propuesta SQL revisada antes de migrar. |
| **V1.5** | **Estadísticas, Presupuestos, Tarjetas, Cuotas y Calendario Financiero** | MICRO | Presupuestos mensuales por categoría; tarjetas de crédito con resúmenes, cierres y planes de cuotas; calendario de vencimientos y suscripciones; estadísticas reales por categoría y período. | V1.4 (cuentas, categorías y movimientos conciliados). |
| **V1.6** | **Patrimonio, Ahorros, Inversiones y Valuaciones** | MACRO | Submódulos dedicados de fondos de ahorro, instrumentos de inversión (plazos fijos, CEDEARs, ETFs, cripto, bonos), historial de valuaciones reales y distribución patrimonial sin doble conteo contra liquidez. | V1.3 (sección Mi patrimonio) y V1.4 (cuentas/transferencias para fondeo exacto). |
| **V1.7** | **Trabajos, Proyectos, Negocios, Rentabilidad y Crecimiento Profesional** | MACRO | Evolución salarial e hitos de carrera; entidades de negocio independientes con clientes, costos, facturación, rentabilidad y participaciones empresariales, manteniendo estricta separación contable entre facturación comercial e ingresos personales. | V1.3 (Mi carrera profesional) y V1.4 (categorías y cuentas). |
| **V1.8** | **Objetivos de Vida, Logros y Sistema de Experiencia Equilibrado** | MACRO | Metas financieras y personales medibles con hitos reales, sistema de logros desbloqueables y calibración equilibrada de experiencia (XP) ligada a disciplina real sin incentivar operaciones artificiales. | V1.5, V1.6 y V1.7 (métricas reales consolidadas de flujo, patrimonio y carrera). |
| **V2.0** | **Mundo Interactivo de CHICHA, Escenarios Evolutivos, Bienes y Propiedades** | MACRO (RPG) | Evolución visual del mundo de CHICHA en Buenos Aires conectada exclusivamente a hitos verificados: mejoras de escenario, representación visual de bienes y propiedades reales y progresión de etapas de vida. | V1.6 (bienes/patrimonio real) y V1.8 (logros y progresión calibrada). |
| **V2.1** | **Asistente Financiero Inteligente** | MICRO + MACRO | Análisis personalizado, alertas de vencimientos, simulaciones de cancelación de deudas y recomendaciones basadas únicamente en datos reales del propietario, respetando privacidad y cero exposición de credenciales. | V1.5–V1.8 (histórico estructurado, categorías, cuotas, patrimonio y objetivos). |

---

## 3. Dependencia de seguridad operativa pendiente (documentada para gestión del propietario)

- **Rotación y revocación de clave privilegiada**: existe una tarea de seguridad operativa pendiente para rotar y revocar la clave privilegiada utilizada durante la configuración previa (por ejemplo `SUPABASE_SERVICE_ROLE_KEY` en Supabase → Project Settings → API y su actualización correspondiente en Vercel → Environment Variables → `Production`).
- Esta tarea debe ser ejecutada **personalmente por el propietario** desde los paneles oficiales de Supabase y Vercel, sin compartir, recuperar ni imprimir valores de claves en el repositorio ni en conversaciones.
