# Estado Actual — Debt Slayer / Life RPG

**Última actualización**: Publicación Definitiva Clean Start 1.1 — Eliminación Total de Datos Predefinidos, Migraciones `003` + `004` Aplicadas y Verificadas en Supabase (`vgrlkblhxpzhsgscquuo`), Merge a `main` Autorizado  
**Rama publicada**: `antigravity/clean-start-1b` → merge a `main`  
**Migraciones aplicadas en producción**: `20261201234856_init_life_rpg_schema`, `20261202003125_allow_chicha_personal_dashboard`, `20261202231943_mvp_financial_engine_deferred_auth` (`002a`), `003_optional_clean_demo_transactions.sql` (SQL Editor con guardias transaccionales) y `20261203025209_user_catalogs_clean_start_004` (`004`) — **`001` (Supabase Auth + RLS privada) sigue diferida**

---

## 1. Auditoría inicial (previa a Fase 1A)

### Estado del repositorio y compilación
- **Git**: `main` sincronizado `0/0` con `origin/main` en `bab9144`, árbol de trabajo limpio.
- **TypeScript (`npx tsc --noEmit`)**: Sin errores.
- **ESLint (`npm run lint`)**: No configurado aún (`next lint` lanza asistente interactivo y advierte deprecación en Next.js 16).
- **Build (`npm run build`)**: Compila correctamente, con advertencia menor de Next.js por detección de un `package-lock.json` en `/Users/matel/package-lock.json` (se silenciará o documentará).
- **Pruebas automatizadas**: No existían tests antes de Fase 1A.

### Auditoría crítica de Supabase, seguridad e integridad de datos
- **RIESGO DE SEGURIDAD DETECTADO (ALTA PRIORIDAD — NO MODIFICADO SIN AUTORIZACIÓN)**:
  - La migración previa `allow_chicha_personal_dashboard` creó políticas RLS `*_chicha_personal_access` que permiten acceso `ALL` a `id/user_id = '11111111-1111-1111-1111-111111111111'` **sin validar `auth.uid()`**.
  - Como `NEXT_PUBLIC_SUPABASE_ANON_KEY` se expone públicamente en el bundle del cliente, cualquier persona con la URL de producción podría leer o escribir las tablas financieras de Chicha por REST API.
  - **Propuesta de resolución (requiere autorización antes de aplicar migración remota)**:
    1. Eliminar las políticas `*_chicha_personal_access` y operar exclusivamente con sesión autenticada (por ejemplo, Next.js Route Handlers con cookie `HttpOnly` + clave secreta en servidor o Supabase Auth con sesión persistente automática/magic-link privado).
    2. Mantener la Preview de Vercel aislada con datos sintéticos (implementado en Fase 1A en el frontend para proteger producción).
- **Estado de datos en producción (verificado en modo solo lectura, intacto)**:
  - `profiles`: 1 registro (`Chicha`, nivel 1, 250 XP, `-450.00`).
  - `assets`: 0 registros (el usuario eliminó los 5 activos de prueba anteriores).
  - `debts`: 0 registros.
  - `physical_stats`: 1 registro.
  - `transactions`: 9 registros — **mezcla detectada** entre 4 movimientos iniciales de seed (`2026-12-01 23:49:28 UTC`) y 5 movimientos reales `asset_removed` (`2026-12-02 00:39 UTC`). No se eliminaron ni modificaron registros.
- **Recurso faltante previo**: `/public/avatar-chicha.jpg` no existía en el repositorio; el avatar caía al ícono genérico `User` de Lucide.
- **Imagen de referencia en Fase 1A**: El prompt mencionó una caricatura adjunta, pero no llegó ningún archivo adjunto en el payload del mensaje; el personaje se diseñó fielmente con base en todos los rasgos detallados en la especificación y con arquitectura modular por capas para ajustes rápidos.

---

## 2. Funcionalidades implementadas (hasta Fase 1A.2)

1. **Avatar definitivo CHICHA de alta fidelidad + escenario porteño independiente** (`components/chicha/` + `public/sprites/chicha/`):
   - Reemplazado el rig SVG de 64×96 por una **arquitectura de sprites pixel art originales de alta resolución alineados al píxel** (`291×640` WebP lossless transparentes con fidelidad fiel a la caricatura de referencia: rostro, peinado ondulado, bigote y barba, buzo negro con capucha, cargo oscuros, zapatillas oliva/beige y rim-light magenta/cian).
   - **7 sprites precargados (0 ms de cambio)**: `idle`, `blink`, `happy`, `focused`, `worried`, `celebrating`, `levelUp`.
   - **Escenario independiente (`bg-buenos-aires.webp` + capas vivas en `BuenosAiresScene.tsx`)**: callejón urbano nocturno de Buenos Aires con ladrillos, unidad de aire, reja, cartel neón cian `BUENOS AIRES`, puertas grafiteadas, asfalto mojado con charcos magenta/cian, cables, silueta del Obelisco en la niebla, lluvia animada y reflejos reactivos al estado — sin HUD ni textos financieros estáticos incrustados.
   - **Animaciones e interacciones**: respiración anclada a los pies, parpadeo automático real (`chicha-blink`), parallax 2.5D en escritorio, clic/toque con rebote y burbuja dinámica, partículas pixeladas en `celebrating`/`levelUp` y soporte completo de `prefers-reduced-motion`.
2. **Terminología financiera real en español de Argentina**:
   - Reemplazo integral de jerga gamer (*Jefe/Boss* → *Deuda*, *Atacar* → *Pagar deuda*, *Loot* → *Activos*, *Battle Log* → *Historial de movimientos*, *Cash Flow* → *Flujo de dinero*, *Net Worth* → *Patrimonio neto*, *HP* → *Salud financiera*, *XP* → *Experiencia*, *LVL* → *Nivel*).
3. **Reorganización del dashboard**:
   - Prioridad estrictamente financiera: (1) CHICHA y progresión, (2) Dinero disponible y patrimonio neto, (3) Ingresos y gastos, (4) Deudas, (5) Activos, (6) Evolución financiera, (7) Historial de movimientos, (8) **Estado físico y hábitos al final** con menor protagonismo visual.
4. **Aislamiento de Preview / Sandbox**:
   - En entornos Vercel Preview (`NEXT_PUBLIC_VERCEL_ENV === 'preview'`) o con `?sandbox=1`, el dashboard funciona en modo sintético aislado sin escribir en Supabase de producción, e incluye un selector discreto para probar los 6 estados de CHICHA.
5. **Pruebas automatizadas focalizadas** (`tests/phase1a.test.ts`):
   - Validación de fórmulas financieras, progresión de niveles/experiencia, estados del avatar, ordenamiento de secciones y ausencia de terminología legada (`5/5` en verde).

### Validaciones reales ejecutadas (hasta Preparación de Producción)
- `npm run lint` (`eslint .` con `eslint.config.mjs`): **0 errores, 0 advertencias**.
- `npx tsc --noEmit`: **0 errores**.
- `npm test` (`node --test tests/*.test.ts`): **17/17 pruebas aprobadas** (`phase1a.test.ts`, `security-and-avatar.test.ts` y `financial-engine-mvp.test.ts`).
- `npm run build`: build de producción completado sin errores (`/` prerenderizado + `First Load JS` 370 kB).
- **PostgreSQL aislado (`PGlite`)**:
  - Migraciones `001` + `002` validadas (RLS estricta, `GRANT ... TO authenticated`, bloqueo `anon`/otra cuenta/spoofing).
  - Migración compatible diferida [002a_mvp_financial_engine_deferred_auth.sql](../supabase/proposals/002a_mvp_financial_engine_deferred_auth.sql) validada de punta a punta: preservación de los 9 registros existentes, cero ampliación de permisos, 6 RPCs atómicas `SECURITY INVOKER` con idempotencia `client_tx_id`, persistencia tras recarga, rollback atómico ante error sin escrituras parciales y ruta de actualización limpia hacia `001`.
- **Advertencia visible de acceso no privado**: banner permanente en `LifeRpgDashboard.tsx` cuando `!isSandbox && !strictAuthEnabled`, recordando usar únicamente datos de prueba no sensibles hasta activar Supabase Auth + RLS.
- **Navegador real (Chrome headless contra build de producción en `?sandbox=1`)**: `0` desbordes horizontales en `320`, `390`, `768`, `1280` y `1440` px; modales `Saldos iniciales` y `Pagar deuda` con partida doble verificados; `0` errores de consola/excepciones; `0` requests a `supabase.co`.
- **Integridad de base de producción (`vgrlkblhxpzhsgscquuo`)**: confirmada 100% intacta (`profiles: 1`, `assets: 0`, `debts: 0`, `physical_stats: 1`, `transactions: 9`, todas clasificadas en [PREPARACION_PRODUCCION_Y_DATOS_INICIALES.md](./PREPARACION_PRODUCCION_Y_DATOS_INICIALES.md)).
- **Motor financiero MVP implementado**:
  - `Patrimonio neto = Liquidez (Banco + Efectivo) + Activos − Deudas pendientes` (cero doble conteo).
  - Pagos de deuda descuentan Banco/Efectivo y reducen deuda (`Δ Patrimonio neto = 0`).
  - Compras de activos diferencian origen (`Preexistente` vs `Desde Banco` / `Desde Efectivo`) y soportan `USD` y `ARS`.
  - Gastos con tarjeta suman a la deuda de tarjeta sin descontar liquidez (cero duplicación).
  - Flujo del mes calculado sobre todos los movimientos del mes calendario sin corte en 80 filas, excluyendo saldos iniciales (`initial_balance`, `debt_initial`).
  - Gráfico `ProgressionChart` basado únicamente en snapshots reales (`financial_snapshots`) sin interpolaciones ficticias.

---

## 3. Decisiones técnicas clave

- **Sprites pixel art alineados por capas + escenario independiente (`components/chicha/` + `public/sprites/chicha/`)**: 7 sprites WebP lossless precargados (`idle`, `blink`, `happy`, `focused`, `worried`, `celebrating`, `levelUp`) sobre escenario porteño desacoplado (`bg-buenos-aires.webp`), con respeto estricto de `prefers-reduced-motion`.
- **Motor financiero MVP de partida doble atómica (`002a`)**: `Patrimonio neto = Liquidez (Banco + Efectivo) + Activos − Deudas pendientes`, ejecutado mediante 6 funciones RPC `SECURITY INVOKER` (`mvp_set_initial_balances`, `mvp_record_income`, `mvp_record_expense`, `mvp_record_debt_payment`, `mvp_record_asset_addition`, `mvp_record_debt_creation`) con clave de idempotencia única `client_tx_id` y tabla `public.financial_snapshots`.
- **Node 24 native test runner (`node --test`)**: cero dependencias pesadas adicionales para pruebas unitarias rápidas (`17/17` en verde).

---

## 4. Publicación Clean Start 1.1 en producción y pendientes de seguridad

1. **Migraciones `002a`, `003` y `004` aplicadas y verificadas en producción (`vgrlkblhxpzhsgscquuo`)**:
   - Respaldo completo recuperable previo a la limpieza guardado fuera del repositorio (`backup_vgrlkblhxpzhsgscquuo_pre_003_004.json`).
   - **`003_optional_clean_demo_transactions.sql`**: ejecutada desde el SQL Editor de Supabase con guardias transaccionales estrictas; eliminó exclusivamente los 9 registros demo auditados, habilitó `NULL` para diferenciar *Sin registrar* vs *US\$ 0*, actualizó las RPCs `mvp_*` (`SECURITY INVOKER`) y dejó a `CHICHA` en Nivel `1`, `0 XP`, todos los saldos financieros y datos físicos en `NULL`.
   - **`20261203025209_user_catalogs_clean_start_004` (`004`)**: creó `public.income_sources`, `public.user_projects`, `public.expense_templates`, `public.custom_habits` (todas con RLS activa y políticas espejo del alcance temporal actual) y `public.transactions.project_id`.
   - **Estado verificado de producción**: `profiles: 1` (`CHICHA`, nivel `1`, `0 XP`, campos en `NULL`), `physical_stats: 1` (`weight_kg`, `target_weight_kg`, `sportclub_sessions_week` en `NULL`), `debts: 0`, `assets: 0`, `transactions: 0`, `financial_snapshots: 0`, `income_sources: 0`, `user_projects: 0`, `expense_templates: 0`, `custom_habits: 0`.
2. **Eliminación total de datos predefinidos y pruebas de regresión**:
   - Eliminados `INCOME_PRESETS`, `EXPENSE_PRESETS`, `HABIT_PRESETS` y cualquier fixture sintético del código de runtime; prueba automatizada en `tests/clean-start.test.ts` bloquea su reintroducción (`22/22` tests en verde).
   - Preview aislada arranca completamente vacía con persistencia local aislada (`debt_slayer_sandbox_v1`) y botón *Reiniciar vacía*; Producción utiliza exclusivamente Supabase.
3. **Cierre de seguridad RLS + Supabase Auth (DIFERIDO — obligatorio antes de cargar datos financieros reales sensibles)**:
   - `001_harden_rls_and_migrate_owner.sql` NO fue ejecutada por decisión explícita del propietario para continuar usando el entorno en modo prueba con datos no sensibles.
   - Se mantiene visible el banner permanente `Acceso temporal sin autenticación privada` en producción hasta activar Supabase Auth + RLS (`NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`).
   - **Requisito obligatorio al activar Supabase Auth**: extender el cierre de seguridad (`001`) para proteger también las 4 nuevas tablas de catálogos personalizados (`income_sources`, `user_projects`, `expense_templates`, `custom_habits`), eliminando sus políticas `*_chicha_personal_access`, revocando `anon`, migrando su `user_id` al `auth.uid()` del propietario y aplicando RLS estricta con `app_metadata.debt_slayer_owner = true`.

---

## 5. Próximos pasos sugeridos (Fase 2 — Privacidad y Datos Reales)

1. Cuando el propietario decida pasar de datos de prueba a datos financieros reales, ejecutar el cierre de seguridad con Supabase Auth (`001` ampliada a `financial_snapshots` y las 4 tablas de `004` + `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`).
2. Agregar evoluciones visuales desbloqueables para CHICHA y nuevos escenarios porteños vinculados a hitos financieros reales.
3. Agregar workflow de CI en GitHub Actions (`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`).


---

## 5. Iteración Debt Slayer V1.2 (`antigravity/debt-slayer-v1.2` — Endurecimiento de seguridad completo, pausa coordinada antes de `005`/`001` y merge a `main`)

> **Estado de producción:** Intacta (`main` en `a192f642cdad780b89a7dcbfe476dae0c913cc61`; migraciones aplicadas: `002a`, `003`, `004`). Respaldo fresco pre-`005` verificado (`backup_vgrlkblhxpzhsgscquuo_pre_005_v12.json`, SHA-256 `4762ea171d617036e6ae2b0a7beb5eddcd074f4a8980969ffa085628f8b9b2d5`). Pendiente únicamente carga de variables privadas en Vercel Production + ejecución de `005` y `001` en Supabase SQL Editor (por auto-cancelación de DDL del cliente MCP y ausencia de CLI/MCP de Vercel) antes del merge final a `main`.

### Mejoras implementadas y endurecimiento final (4 bloques + seguridad estricta)

1. **Bloque A — Terminal de Acceso Privado de Ciencia Ficción + Seguridad Estricta**:
   - `components/SecretAccessTerminal.tsx`: pantalla completa dark cyberpunk aprobada en Preview (sin cambios visuales en esta fase).
   - **Rate limiter persistente fail-closed (`lib/serverAuth.ts` + `005`)**: en producción estricta (`NODE_ENV=production` + `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`) exige backend persistente (`public.auth_rate_limits` vía `SUPABASE_SERVICE_ROLE_KEY` o Upstash Redis). Si falta o falla devuelve **HTTP `503`** sin fallback silencioso a `Map`. Reserva atómica `ds_auth_rate_limit_consume` (`SELECT ... FOR UPDATE`) previa a verificar credenciales, confiando en Vercel solo en `x-vercel-forwarded-for` / `x-real-ip` con hash **HMAC-SHA256**.
   - **Protección de `refreshToken` y tokens en navegador (`app/api/auth/*` + `utils/supabase/client.ts`)**: `POST /api/auth/terminal` y `GET /api/auth/session` **nunca** devuelven `refreshToken` en JSON (reside exclusivamente en cookie `HttpOnly; Secure; SameSite=Lax`). El cliente Supabase estricto usa callback nativo `accessToken: async () => ...` con JWT de corta duración únicamente en memoria JS, `exp` decodificado real, `Cache-Control: no-store`, validación CSRF/Origin (`403`) y coordinación multi-pestaña (`navigator.locks` + `BroadcastChannel`).
   - `supabase/proposals/001_harden_rls_and_migrate_owner.sql`: configurada con el `OWNER_AUTH_UID` real verificado (`e144f7c7-b292-4579-9afb-7c8a633ba44a`), bloqueos de tabla, guardias transaccionales (`auth.users`, `email_confirmed_at IS NOT NULL`, sumas y conteos exactos), preservación de columnas ARS/USD, cobertura de las **11 tablas** + `auth_rate_limits` y revocación de `anon` en todas las RPCs `mvp_*`.
   - **Validaciones ejecutadas**: `npx tsc --noEmit` (0 errores), `npm run lint` (0 errores), `npm test` (**26/26** en verde), `npm run build` OK, auditoría de bundle `.next/static/` (cero secretos) y prueba E2E aislada con `PGlite` + Next.js producción (respaldo real + `005` + `001` sin modificar, CSRF `403`, falla de backend `503`, ráfaga concurrente de 10 requests limitada a 5 intentos en Auth, cero `refreshToken` en JSON, operaciones PostgREST/RPC autenticadas vía `accessToken`, rotación, logout, recuperación y bloqueo a `anon`/cuenta ajena).
2. **Bloque B — Orden Manual y Prioridad de Deudas**:
   - Eliminado el ordenamiento automático por `total_amount`.
   - `components/DebtCard.tsx` + `lib/rpgLogic.ts`: drag-and-drop con indicador visual, botones ↑/↓, accesibilidad por teclado, posición `#1` destacada sutilmente, nuevas deudas al final, deudas saldadas separadas abajo y persistencia atómica vía `mvp_reorder_debts` sin alterar saldos, patrimonio ni experiencia.
3. **Bloque C — Liquidez Independiente en Pesos (ARS) y Dólares (USD)**:
   - Separación nominal completa en `profiles` (`bank_balance_ars`, `cash_balance_ars`, `bank_balance_usd`, `cash_balance_usd`, `usd_ars_rate`) y en `HeroSection.tsx`, `TopBar.tsx`, `InitialSetupModal.tsx`, `QuickEventModal.tsx` y `PayDebtModal.tsx`.
   - Cambiar la cotización manual nunca altera saldos nominales ARS ni USD; sin cotización y con saldo ARS ≠ 0 muestra `Pendiente de cotización`; gastos/ingresos ARS afectan solo ARS y pagos de deuda desde ARS exigen confirmación explícita de conversión.
4. **Bloque D — Trabajos Actuales + Propuesta SQL `005` + Documentación**:
   - `components/JobsPanel.tsx` ubicado **antes de Proyectos**, vacío al inicio (cero presets), con resumen de trabajos activos, ingreso mensual estimado separado en ARS y USD, próximos cobros, CRUD completo, confirmación para eliminar preservando historial (`ON DELETE SET NULL`), cobro real vinculado por `job_id` y aviso anti-duplicado.
   - Propuesta SQL [005_v12_multicurrency_priority_jobs.sql](../supabase/proposals/005_v12_multicurrency_priority_jobs.sql) (sin políticas `anon` en `user_jobs`) y guía [MIGRACION_Y_CONCILIACION_V12.md](./MIGRACION_Y_CONCILIACION_V12.md).

### Validaciones reales ejecutadas en V1.2 (incluye endurecimiento de seguridad pre-publicación)
- `npx tsc --noEmit`: 0 errores.
- `npm run lint`: 0 errores, 0 advertencias.
- `npm test`: **26/26 pruebas aprobadas** (incluyendo `tests/v12-features.test.ts`).
- `npm run build`: exitoso (`/` + 5 rutas dinámicas `/api/auth/*` incluyendo `/api/auth/recovery/complete` + Middleware), 0 secretos/variables de servidor en `.next/static/`.
- **Pruebas reales de autenticación y persistencia en entorno aislado (`PGlite` + Next.js producción + Supabase Auth/PostgREST aislado sobre el respaldo real `2026-12-03T04:23:26Z`)**:
  - Preservación íntegra de los datos reales de producción (`7` deudas, `1` activo, `2` proyectos, `11` transacciones, `1` snapshot, CHICHA `400 XP`).
  - Rate limiter persistente multi-instancia en `public.auth_rate_limits` (IPs hasheadas SHA-256, bloqueo HTTP `429` al 5º intento entre instancias, tabla/RPCs inaccesibles para `anon` y `authenticated`).
  - Login real con código que contiene espacios, cookies `HttpOnly; SameSite=Lax`, ejecución de operaciones financieras reales portando JWT del propietario (`Authorization: Bearer <owner_jwt>`) bajo RLS estricta de 11 tablas (`anon` bloqueado y cuenta ajena con `0` filas).
  - Renovación/rotación automática de JWT expirado vía `GET /api/auth/session`, cierre de sesión global con revocación real (`401` posterior) y recuperación completa (`POST /api/auth/recovery` + `POST /api/auth/recovery/complete` bloqueando cuentas ajenas).
- **Chrome headless E2E**: terminal (idle/denegado/concedido + video `.mp4`), liquidez ARS/USD independiente + invarianza ante cotización, trabajos antes de proyectos, prioridad manual de deudas, persistencia tras recarga, responsive (`320`, `390`, `768`, `1280`, `1440` px sin desborde), `prefers-reduced-motion: reduce`, `0` errores de consola y `0` llamadas a Supabase en Preview.

---

## 6. Iteración Debt Slayer V1.3 — Arquitectura MICRO + MACRO (`antigravity/debt-slayer-v1.3` — Lista para Draft PR / Preview aislada)

> **Estado de producción:** Intacta (`main` en `0269982cea5417639b30624b38b66637dc9b88a0`; V1.2 publicada con RLS estricta y `0` políticas públicas legadas). En V1.3 **no se ejecutaron migraciones remotas**, no se modificó el esquema ni se tocó ningún registro de producción (`profiles: 1`, `debts: 7`, `assets: 1`, `projects: 2`, `jobs: 0`, `transactions: 11`, `snapshots: 1`).

### Arquitectura implementada
- **Shell autenticado persistente + Rutas App Router**:
  - `app/(app)/layout.tsx` mantiene montado `<LifeRpgDashboard />` como único estado financiero y puerta de seguridad (`<SecretAccessTerminal />`) a través de `/` (**Inicio**), `/finanzas` (**Finanzas — MICRO**) y `/mi-mundo` (**Mi mundo — MACRO**).
  - Navegación instantánea sin recarga completa, historial Atrás/Adelante nativo, preservación de `?sandbox=1` en Preview, cero solicitudes duplicadas a Supabase y montaje exclusivo de la vista activa (CHICHA jamás corre duplicado fuera de pantalla).
- **Navegación principal (`components/navigation/AppNavigation.tsx`)**:
  - Escritorio (`lg+`): barra lateral compacta cyberpunk con botón destacado `+ REGISTRAR`, indicador activo y telemetría rápida.
  - Móvil (`< lg`): barra inferior fija con `Inicio`, `Finanzas`, `Registrar (+)` destacado y `Mi mundo`, respetando `env(safe-area-inset-bottom)` y ocultándose automáticamente al abrir modales o el panel de registro.
- **Separación MICRO + MACRO sobre motor financiero único**:
  - **Inicio (`components/views/InicioView.tsx`)**: CHICHA protagonista (sin rediseñar), progresión, resumen financiero compacto real (ARS, USD, patrimonio, flujo, deudas, prioridad `#1`), *Mi situación hoy* (movimientos recientes, próximos cobros, compromisos próximos, pago rápido de deuda `#1`) y accesos directos.
  - **Finanzas — MICRO (`components/views/FinanzasView.tsx`)**: `LiquidityPanel` (ARS/USD independientes + cotización), `CashFlowDeck` operativo (`Ingresos frecuentes`, cobros laborales/proyectos, `Gastos variables` y `Gastos fijos`), `MovementLog` mejorado con fecha, tipo, concepto, importe, moneda, cuenta y filtros exclusivos de visualización (Tipo, Moneda y Período) sin alterar saldos, y sección de planificación arquitectónica sin controles ficticios.
  - **Mi mundo — MACRO (`components/views/MiMundoView.tsx`)**: evolución de CHICHA + `ProgressionChart`, `Mi patrimonio` sin doble conteo de liquidez, `Mis deudas` (prioridad manual `#1..#N`, drag & drop, flechas y pagos), `Mis activos`, `Mi carrera profesional` (`JobsPanel` antes de `ProjectsPanel` + nota arquitectónica V1.7 para Negocios) y `PhysicalStatusPanel` al final.
  - **Registro centralizado (`components/QuickRegisterSheet.tsx`)**: acción global `Registrar (+)` organizada en 4 grupos (*Finanzas*, *Patrimonio*, *Carrera*, *Vida personal*), reutilizando el 100% de los modales y operaciones atómicas existentes.
- **Roadmap oficial**: creado [ROADMAP_MICRO_MACRO.md](./ROADMAP_MICRO_MACRO.md) (V1.3 → V2.1, dependencias, reglas contables invariantes y documentación de la tarea operativa pendiente de rotación/revocación manual de clave privilegiada por parte del propietario).

### Validaciones reales ejecutadas en V1.3 (incluye Control de Calidad Autónomo por 4 Agentes + CI Permanente)
- **Correcciones detectadas por revisión independiente (4/4 resueltas)**:
  1. Filtros `Ingresos` y `Gastos` en `lib/navigation.ts` + `MovementLog.tsx` ahora excluyen altas, revaluaciones, bajas de activos y ajustes de deuda (agrupados en la pestaña dedicada `Activos`).
  2. Cálculo calendario exacto UTC en `computeNextOccurrenceOfDayOfMonth` (`lib/navigation.ts`) y `computeJobsSummary` (`lib/rpgLogic.ts`) contemplando meses de 28/29/30/31 días, febrero, años bisiestos y cambio de año.
  3. Diferenciación explícita en `InicioView.tsx` entre *Deuda prioritaria (#1)* (`Pendiente real`) y *Cobros y compromisos previstos* (`Previstos`).
  4. Selector `register-debt-select` en `QuickRegisterSheet.tsx` permitiendo elegir cualquier deuda pendiente (`#1..#N`) con `#1 (Sugerida)` preseleccionada.
- **Auditoría autónoma por 4 subagentes independientes (`0 CRÍTICOS`, `10 ALTOS` resueltos + `MEDIOS` clave resueltos)**:
  - **Agente A (Finanzas MICRO)**: preservación de signo negativo y decimales al editar saldos/TC (`InitialSetupModal.tsx`), visibilidad nominal de ingresos/gastos ARS registrados sin cotización + revaluación automática al cargar TC (`lib/rpgLogic.ts`, `InicioView.tsx`, `FinanzasView.tsx`, `CashFlowDeck.tsx`), filtro de moneda excluyendo hábitos/peso (`lib/navigation.ts`) y fecha+hora (`dd/MM HH:mm`) en historial (`MovementLog.tsx`).
  - **Agente B (Mi mundo MACRO)**: preservación de la deuda seleccionada ante re-renders en `QuickRegisterSheet.tsx`, consumo limpio de `openJobFormNonce`/`openProjectFormNonce` al regresar a `/mi-mundo`, y corrección de estado vacío fantasma + formato XP/kg en `InicioView.tsx`.
  - **Agente C (Diseño, UX, Responsive y A11y)**: `viewportFit: 'cover'` en `app/layout.tsx` para safe-area real en iOS, `role="dialog"` + `aria-modal="true"` + bloqueo de scroll + restauración de foco en los 4 modales, `role="alert"` / `aria-live="polite"` en errores y toasts, `useReducedMotion()` en `ProgressionChart.tsx`, `scroll-mt-20` en anclas internas, `aria-label` en botones de ícono (`TopBar`, `AssetsPanel`), texto ARS correcto en `QuickEventModal.tsx` y grillas adaptativas para `320px`.
  - **Agente D (Seguridad e Integridad)**: limpieza integral de sesión/modales/estados (`resetAuthenticatedSessionState`) en `LifeRpgDashboard.tsx`, lock single-flight `refreshAccessTokenFromServer()` en `hydrateChicha`, propagación de `LOGGED_OUT` a la pestaña activa y revalidación de JWT en `BroadcastChannel` (`utils/supabase/client.ts`), `getSupabaseClient()` nulo en Preview aislada, manejo de `AuthSessionExpiredError` en todos los handlers CRUD, anonimización de UUID en `tests/v12-features.test.ts` y redacción de saldos personales en `docs/MIGRACION_Y_CONCILIACION_V12.md`.
- **Resultados de pruebas ejecutadas**:
  - `npx tsc --noEmit`: **0 errores**.
  - `npm run lint`: **0 errores, 0 advertencias**.
  - `npm test`: **34/34 pruebas aprobadas** (`clean-start`, `financial-engine-mvp`, `phase1a`, `security-and-avatar`, `v12-features`, `v13-micro-macro`).
  - `npm run build`: exitoso (`/`, `/finanzas`, `/mi-mundo` + 5 endpoints `/api/auth/*` + Middleware), `0` secretos en `.next/static/`.
  - **Escenario integral de 14 pasos en entorno real aislado (`PGlite` PostgreSQL + RLS estricta `001` + Next.js modo estricto + Chrome headless + cuenta sintética QA)**: `QA_14STEP_FULL_PASSED` — conciliación matemática exacta (`ARS 1.920.000`, `USD 1.450`, `TC 1.200`, `Activos 300`, `Deudas 500`, `Patrimonio +2.850`, `Nivel 1`, `440 XP`, `9` movimientos, orden `Tarjeta QA Beta -> Préstamo QA Alpha`), `0` consultas GET duplicadas al navegar, idempotencia `client_tx_id` verificada, logout/re-login verificado, bloqueo `anon` (`403`) y cuenta ajena (`0` filas), `0` requests a producción y `0` errores de consola.
  - **Pipeline permanente de CI (`docs/ci.github-workflow.yml` + `scripts/ci-browser-e2e.mjs` + `docs/QA_Y_PRUEBAS_AUTOMATICAS.md`)**: `npm run test:e2e` → `CI_BROWSER_E2E_PASSED` (`0` desborde horizontal en `320`, `390`, `768`, `1280` y `1440` px, `0` requests a Supabase, `0` errores JS). Nota: el PAT configurado actualmente en Git no cuenta con permiso `workflow` para crear `.github/workflows/ci.yml` vía push remoto, por lo que el archivo quedó listo y validado en `docs/ci.github-workflow.yml` para activarlo en 1 paso desde GitHub UI o con un token con scope `workflow`.
- **Veredicto QA**: **GO** para merge a `main` una vez aprobado por el propietario (sin merge ni despliegue a producción todavía).
