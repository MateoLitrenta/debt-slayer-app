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
│   ├── api/auth/                      # Autenticación real en servidor (terminal, session, logout, recovery con cookies HttpOnly y rate limit)
│   ├── globals.css                    # Tema dark (#0f1115), neumorfismo (#1a1d24), animaciones, terminal sci-fi y reduced-motion
│   ├── layout.tsx                     # Root layout y Google Fonts (Inter, Space Grotesk, JetBrains Mono)
│   └── page.tsx                       # Punto de entrada -> <LifeRpgDashboard />
├── components/
│   ├── chicha/                        # Sistema modular del personaje CHICHA y escenario
│   │   ├── types.ts                   # Estados (idle, happy, focused, worried, celebrating, levelUp) y contratos de sprites/escenas
│   │   ├── BuenosAiresScene.tsx       # Escenario nocturno porteño independiente (fondo pixel art, neones reactivos, lluvia y reflejos)
│   │   ├── ChichaCharacterRig.tsx     # Rig animado de alta fidelidad por sprites pixel art alineados (6 estados + parpadeo + física)
│   │   └── ChichaStage.tsx            # Contenedor interactivo con Framer Motion, parallax 2.5D, parpadeo, clic/toque y selector sandbox
│   ├── SecretAccessTerminal.tsx       # Terminal de acceso privado de ciencia ficción (campo único enmascarado, validación en servidor)
│   ├── AuthGatePanel.tsx              # Wrapper compatible que delega en SecretAccessTerminal
│   ├── InitialSetupModal.tsx          # Saldos independientes en Pesos (ARS), Dólares (USD) y cotización manual sin conversión forzada
│   ├── JobsPanel.tsx                  # Trabajos actuales (ubicado ANTES de Proyectos, vacío al inicio, CRUD + cobros confirmados)
│   ├── LifeRpgDashboard.tsx           # Contenedor principal del dashboard y sincronización con Supabase
│   ├── TopBar.tsx                     # Barra superior con indicadores financieros ARS/USD y accesos rápidos
│   ├── HeroSection.tsx                # Sección principal: CHICHA, progresión, Dinero disponible (ARS y USD independientes) y Patrimonio neto
│   ├── CashFlowDeck.tsx               # Flujo de dinero 100% personalizable: Ingresos frecuentes, Proyectos, Gastos variables y Gastos fijos (vacíos al inicio)
│   ├── DebtCard.tsx                   # Tarjeta de deuda con orden manual de prioridad (#1..#N, drag & drop, ↑/↓, teclado) y "Pagar deuda"
│   ├── AssetsPanel.tsx                # Panel de activos (bienes en USD) con alta, edición inline y eliminación
│   ├── ProgressionChart.tsx           # Gráfico Recharts lineal de 3 líneas sobre snapshots reales (estado vacío sin datos)
│   ├── MovementLog.tsx                # Historial de movimientos estilo consola financiera
│   ├── PhysicalStatusPanel.tsx        # Estado físico y hábitos personalizados (ubicado al final del dashboard, vacío al inicio)
│   ├── PayDebtModal.tsx               # Modal de pago de deuda multimoneda con confirmación explícita de conversión ARS→USD
│   └── QuickEventModal.tsx            # Modal multipropósito para ingresos, gastos, nuevas deudas y nuevos activos (sin presets precargados)
├── public/
│   └── sprites/chicha/                # Recursos originales pixel art independientes (bg-buenos-aires.webp + 7 sprites chicha-*.webp)
├── lib/
│   ├── rpgLogic.ts                    # Fórmulas financieras multimoneda ARS/USD, prioridad manual de deudas, trabajos y estado vacío
│   ├── lifeRpgService.ts              # Operaciones Supabase atómicas (RPCs mvp_* / v2) y CRUD de catálogos/trabajos con bloqueo en Preview
│   ├── authGuard.ts                   # Validación de sesión propietaria (Supabase Auth + app_metadata) y guardias de escritura
│   └── serverAuth.ts                  # Solo servidor: autenticación terminal contra Supabase Auth, rate limiting y cookies HttpOnly
├── middleware.ts                      # Cabeceras de seguridad (X-Frame-Options, nosniff, Referrer-Policy, no-store en /api/auth/*)
├── types/database.ts                  # Contratos TypeScript de las tablas de Supabase (NO renombrar columnas)
├── utils/supabase/client.ts           # Cliente Supabase (`persistSession: false` en modo estricto) y detección de modo Preview/Sandbox
├── supabase/
│   ├── schema.sql                     # Referencia SQL del esquema
│   └── proposals/                     # Propuestas SQL (`002a`, `003`, `004` aplicadas; `005` y `001` actualizadas para V1.2 — NO ejecutar sin aprobación)
├── tests/                             # Pruebas automatizadas (Node test runner, tests/*.test.ts + fixtures aislados en tests/fixtures.ts)
├── eslint.config.mjs                  # Configuración ESLint flat config (next/core-web-vitals + next/typescript)
└── docs/
    ├── ESTADO_ACTUAL.md               # Estado vivo del proyecto, auditoría y decisiones técnicas
    ├── SEGURIDAD_SUPABASE_AUTH_RLS.md # Auditoría de seguridad RLS y configuración privada de la terminal V1.2
    ├── AUDITORIA_MOTOR_FINANCIERO.md  # Auditoría contable de fórmulas y diferenciación Patrimonio/Disponible/Flujo
    ├── PREPARACION_PRODUCCION_Y_DATOS_INICIALES.md # Guía coordinada de publicación segura y carga de datos reales
    └── MIGRACION_Y_CONCILIACION_V12.md # Auditoría de datos reales existentes, orden de migración 005+001 y conciliación manual
```

## 3. Convenciones de desarrollo

- **Idioma de UI**: Español natural de Argentina.
- **Terminología financiera real**: Usar *Deuda / Deudas*, *Nueva deuda*, *Pagar deuda*, *Importe pagado*, *Activos*, *Historial de movimientos*, *Flujo de dinero*, *Patrimonio neto*, *Salud financiera*, *Experiencia*, *Nivel*. Conservar la estética gamer sin usar jerga de combate (*Jefe*, *Atacar*, *Loot*, *Daño* en pagos, *Battle Log*).
- **Contratos de datos estables**: No renombrar tablas, columnas (`profiles`, `debts`, `assets`, `physical_stats`, `transactions`, `financial_snapshots`, `income_sources`, `user_projects`, `expense_templates`, `custom_habits`, `user_jobs`) ni tipos persistidos en `transactions.type` únicamente por cambios visuales.
- **Cero datos predefinidos en runtime (Clean Start 1.1 + V1.2)**: Queda prohibido incluir trabajos, ingresos frecuentes, proyectos, gastos variables/fijos, hábitos o métricas físicas hardcodeadas en `app/`, `components/`, `lib/`, `types/` o `utils/`. Toda partida nueva (Preview o Producción) arranca vacía diferenciando campos sin registrar (`null`) de valores registrados en `0`. Los fixtures sintéticos solo viven en `tests/fixtures.ts`.
- **Estado de migraciones y seguridad (V1.2 en rama `antigravity/debt-slayer-v1.2`)**: En producción (`vgrlkblhxpzhsgscquuo`) siguen aplicadas únicamente `002a`, `003` y `004` (datos reales respaldados en `backup_vgrlkblhxpzhsgscquuo_pre_005_v12.json`, SHA-256 `4762ea171d617036e6ae2b0a7beb5eddcd074f4a8980969ffa085628f8b9b2d5`: CHICHA con `400 XP`, 7 deudas, 1 activo, 2 proyectos, 11 movimientos y 1 snapshot). Endurecimiento V1.2 completado y validado en entorno aislado (`PGlite` + Next.js prod): rate limiter persistente fail-closed (HTTP `503` si falta o falla el backend en producción estricta, reserva atómica `ds_auth_rate_limit_consume` con `FOR UPDATE`, IP confiable en Vercel con HMAC-SHA256), CSRF/Origin (`403`), **cero `refreshToken` en respuestas JSON** (exclusivo en cookie `HttpOnly; Secure; SameSite=Lax`), cliente Supabase en modo `accessToken` solo en memoria con coordinación multi-pestaña (`navigator.locks` + `BroadcastChannel`), y `001_harden_rls_and_migrate_owner.sql` configurada con el `OWNER_AUTH_UID` verificado (`e144f7c7-b292-4579-9afb-7c8a633ba44a`). Pendiente ejecución coordinada de `005` + carga de variables privadas en Vercel Production + ejecución de `001` + merge a `main`. Jamás hardcodear códigos secretos ni correos en el repositorio.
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
