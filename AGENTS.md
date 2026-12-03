# AGENTS.md — Debt Slayer / Life RPG

Guía operativa y reglas obligatorias para cualquier agente o desarrollador que trabaje en este repositorio.

## 1. Propósito del proyecto

**Debt Slayer (Life RPG)** es una aplicación financiera personal con estética oscura de videojuego RPG/cyberpunk. Representa la evolución económica real del usuario a través de **CHICHA** (personaje interactivo pixel art), niveles, experiencia, patrimonio neto, flujo de dinero, deudas, activos y hábitos físicos.

- **Repositorio GitHub**: `https://github.com/MateoLitrenta/debt-slayer-app`
- **Producción**: `https://debt-slayer-app.vercel.app/`
- **Vercel**: `mateolitrenta-gmailcoms-projects / debt-slayer-app`
- **Supabase**: Proyecto `debt-slayer` (`vgrlkblhxpzhsgscquuo`)

## 2. Arquitectura del proyecto

Stack: **Next.js 15 (App Router)**, **React 18**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **Recharts**, **Lucide React**, **Supabase (`@supabase/supabase-js`)**.

```text
├── app/
│   ├── globals.css                    # Tema dark (#0f1115), neumorfismo (#1a1d24), animaciones y reduced-motion
│   ├── layout.tsx                     # Root layout y Google Fonts (Inter, Space Grotesk, JetBrains Mono)
│   └── page.tsx                       # Punto de entrada -> <LifeRpgDashboard />
├── components/
│   ├── chicha/                        # Sistema modular del personaje CHICHA y escenario
│   │   ├── types.ts                   # Estados (idle, happy, focused, worried, celebrating, levelUp) y contratos de sprites/escenas
│   │   ├── BuenosAiresScene.tsx       # Escenario nocturno porteño independiente (fondo pixel art, neones reactivos, lluvia y reflejos)
│   │   ├── ChichaCharacterRig.tsx     # Rig animado de alta fidelidad por sprites pixel art alineados (6 estados + parpadeo + física)
│   │   └── ChichaStage.tsx            # Contenedor interactivo con Framer Motion, parallax 2.5D, parpadeo, clic/toque y selector sandbox
│   ├── AuthGatePanel.tsx              # Acceso privado con sesión persistente, logout y recuperación (detrás de NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH)
│   ├── InitialSetupModal.tsx          # Carga/ajuste de saldos iniciales (Banco, Efectivo en USD/ARS y cotización) sin contar como ingreso
│   ├── LifeRpgDashboard.tsx           # Contenedor principal del dashboard y sincronización con Supabase
│   ├── TopBar.tsx                     # Barra superior con indicadores financieros y accesos rápidos
│   ├── HeroSection.tsx                # Sección principal: CHICHA, progresión (Nivel/Experiencia/Salud financiera) y Patrimonio neto
│   ├── CashFlowDeck.tsx               # Flujo de dinero 100% personalizable: Ingresos frecuentes, Proyectos, Gastos variables y Gastos fijos (vacíos al inicio)
│   ├── DebtCard.tsx                   # Tarjeta de deuda individual con barra de saldo pendiente y botón "Pagar deuda"
│   ├── AssetsPanel.tsx                # Panel de activos (bienes en USD) con alta, edición inline y eliminación
│   ├── ProgressionChart.tsx           # Gráfico Recharts lineal de 3 líneas sobre snapshots reales (estado vacío sin datos)
│   ├── MovementLog.tsx                # Historial de movimientos estilo consola financiera
│   ├── PhysicalStatusPanel.tsx        # Estado físico y hábitos personalizados (ubicado al final del dashboard, vacío al inicio)
│   ├── PayDebtModal.tsx               # Modal de pago de deuda con proyección en vivo
│   └── QuickEventModal.tsx            # Modal multipropósito para ingresos, gastos, nuevas deudas y nuevos activos (sin presets precargados)
├── public/
│   └── sprites/chicha/                # Recursos originales pixel art independientes (bg-buenos-aires.webp + 7 sprites chicha-*.webp)
├── lib/
│   ├── rpgLogic.ts                    # Fórmulas financieras, partida doble, estados de CHICHA y estado vacío (cero presets personales)
│   ├── lifeRpgService.ts              # Operaciones Supabase atómicas (RPCs mvp_*) y CRUD de catálogos personalizados con bloqueo en Preview/Sandbox
│   └── authGuard.ts                   # Validación de sesión propietaria (Supabase Auth + app_metadata) y guardias de escritura
├── types/database.ts                  # Contratos TypeScript de las tablas de Supabase (NO renombrar columnas)
├── utils/supabase/client.ts           # Cliente Supabase y detección de modo Preview/Sandbox seguro
├── supabase/
│   ├── schema.sql                     # Referencia SQL del esquema
│   └── proposals/                     # Propuestas SQL (`002a`, `003`, `004` aplicadas en Clean Start 1.1; `000`/`001` NO ejecutar sin aprobación)
├── tests/                             # Pruebas automatizadas (Node test runner, tests/*.test.ts + fixtures aislados en tests/fixtures.ts)
├── eslint.config.mjs                  # Configuración ESLint flat config (next/core-web-vitals + next/typescript)
└── docs/
    ├── ESTADO_ACTUAL.md               # Estado vivo del proyecto, auditoría y decisiones técnicas
    ├── SEGURIDAD_SUPABASE_AUTH_RLS.md # Auditoría de seguridad RLS y procedimiento de cierre con Supabase Auth
    ├── AUDITORIA_MOTOR_FINANCIERO.md  # Auditoría contable de fórmulas y diferenciación Patrimonio/Disponible/Flujo
    └── PREPARACION_PRODUCCION_Y_DATOS_INICIALES.md # Guía coordinada de publicación segura y carga de datos reales
```

## 3. Convenciones de desarrollo

- **Idioma de UI**: Español natural de Argentina.
- **Terminología financiera real**: Usar *Deuda / Deudas*, *Nueva deuda*, *Pagar deuda*, *Importe pagado*, *Activos*, *Historial de movimientos*, *Flujo de dinero*, *Patrimonio neto*, *Salud financiera*, *Experiencia*, *Nivel*. Conservar la estética gamer sin usar jerga de combate (*Jefe*, *Atacar*, *Loot*, *Daño* en pagos, *Battle Log*).
- **Contratos de datos estables**: No renombrar tablas, columnas (`profiles`, `debts`, `assets`, `physical_stats`, `transactions`, `financial_snapshots`, `income_sources`, `user_projects`, `expense_templates`, `custom_habits`) ni tipos persistidos en `transactions.type` únicamente por cambios visuales.
- **Cero datos predefinidos en runtime (Clean Start 1.1)**: Queda prohibido incluir ingresos frecuentes, proyectos, gastos variables/fijos, hábitos o métricas físicas hardcodeadas en `app/`, `components/`, `lib/`, `types/` o `utils/`. Toda partida nueva (Preview o Producción) arranca vacía diferenciando campos sin registrar (`null`) de valores registrados en `US$ 0`. Los fixtures sintéticos solo viven en `tests/fixtures.ts`.
- **Estado de migraciones y seguridad (Clean Start 1.1 en producción)**: Las migraciones `20261202231943_mvp_financial_engine_deferred_auth` (`002a`), `003_optional_clean_demo_transactions.sql` (ejecutada desde SQL Editor) y `20261203025209_user_catalogs_clean_start_004` (`004`) están aplicadas en Supabase (`vgrlkblhxpzhsgscquuo`) para uso de prueba con datos no sensibles, conservando el banner visible de acceso temporal no privado. La migración `001_harden_rls_and_migrate_owner.sql` sigue diferida y NO debe ejecutarse sin autorización explícita; cuando se active Supabase Auth + RLS, deberá proteger también las 4 nuevas tablas (`income_sources`, `user_projects`, `expense_templates`, `custom_habits`) revocando `anon` y exigiendo `auth.uid()` + `app_metadata.debt_slayer_owner = true`.
- **Accesibilidad y movimiento**: Respetar siempre `prefers-reduced-motion` (tanto en CSS como con `useReducedMotion()` de Framer Motion).
- **Responsive**: Validar siempre en `320px`, `390px`, `768px`, `1280px` y `1440px`, sin desbordamientos horizontales.
- **Separación de capas del avatar**: Mantener el escenario desacoplado del personaje y no incrustar textos, niveles, barras o importes fijos dentro de los gráficos SVG/Canvas.

## 4. Reglas de seguridad e integridad financiera

Esta aplicación administra datos financieros personales reales. **Queda estrictamente prohibido**:

1. Eliminar, reiniciar o modificar registros existentes de producción en Supabase.
2. Insertar ingresos, gastos, activos o deudas ficticios en la base de producción.
3. Deshabilitar RLS o debilitar políticas de seguridad para destrabar errores de conexión.
4. Ejecutar migraciones remotas sin autorización explícita del propietario.
5. Modificar fórmulas financieras sin autorización explícita.
6. Exponer credenciales, `.env.local` o datos personales en GitHub.
7. Permitir escrituras hacia producción desde despliegues Preview de Vercel (en Preview la app debe aislarse con datos sintéticos).

## 5. Flujo de trabajo obligatorio

1. Auditar estado local de Git, remoto (`origin/main`), compilación y estado de datos antes de tocar código.
2. Trabajar siempre en una rama nueva (ej. `antigravity/<nombre-fase>`), nunca directo sobre `main`.
3. Realizar commits pequeños, claros y organizados.
4. Ejecutar todas las validaciones locales antes de abrir PR.
5. Subir la rama a GitHub y abrir un **Pull Request en Draft** contra `main`.
6. Generar y validar una **Preview de Vercel** aislada (sin escritura sobre datos reales).
7. **No hacer merge ni desplegar manualmente en producción** sin aprobación explícita del propietario.

## 6. Comandos de validación

```bash
# Lint (ESLint flat config: next/core-web-vitals + next/typescript)
npm run lint

# Verificación de tipos TypeScript
npx tsc --noEmit

# Pruebas unitarias focalizadas (avatar, seguridad, sandbox, motor financiero)
npm test

# Build de producción Next.js
npm run build

# Desarrollo local
npm run dev
```
