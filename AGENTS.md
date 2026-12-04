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
│   ├── (app)/                         # Route group con layout persistente autenticado (<LifeRpgDashboard /> compartido)
│   │   ├── layout.tsx                 # Shell persistente que conserva sesión y estado único entre rutas
│   │   ├── page.tsx                   # Ruta / -> Inicio (resumen general y CHICHA protagonista)
│   │   ├── finanzas/page.tsx          # Ruta /finanzas -> Finanzas (MICRO: liquidez, flujo, movimientos)
│   │   └── mi-mundo/page.tsx          # Ruta /mi-mundo -> Mi mundo (MACRO: evolución, patrimonio, deudas, activos, carrera, hábitos)
│   ├── api/auth/                      # Autenticación real en servidor (terminal, session, logout, recovery con cookies HttpOnly y rate limit)
│   ├── globals.css                    # Tema dark (#0f1115), neumorfismo (#1a1d24), animaciones, terminal sci-fi y reduced-motion
│   └── layout.tsx                     # Root layout y Google Fonts (Inter, Space Grotesk, JetBrains Mono)
├── components/
│   ├── chicha/                        # Sistema modular del personaje CHICHA y escenario
│   │   ├── types.ts                   # Estados (idle, happy, focused, worried, celebrating, levelUp) y contratos de sprites/escenas
│   │   ├── BuenosAiresScene.tsx       # Escenario nocturno porteño independiente (fondo pixel art, neones reactivos, lluvia y reflejos)
│   │   ├── ChichaCharacterRig.tsx     # Rig animado de alta fidelidad por sprites pixel art alineados (6 estados + parpadeo + física)
│   │   └── ChichaStage.tsx            # Contenedor interactivo con Framer Motion, parallax 2.5D, parpadeo, clic/toque y selector sandbox
│   ├── navigation/
│   │   └── AppNavigation.tsx          # Navegación lateral compacta (escritorio) + barra inferior persistente (móvil, safe-area y oculta en modales)
│   ├── views/
│   │   ├── InicioView.tsx             # Pantalla Inicio: CHICHA, resumen financiero real, Mi situación hoy y accesos directos
│   │   ├── FinanzasView.tsx           # Pantalla Finanzas (MICRO): liquidez ARS/USD, ingresos/gastos operativos, movimientos con filtros
│   │   └── MiMundoView.tsx            # Pantalla Mi mundo (MACRO): evolución, patrimonio, deudas, activos, carrera (trabajos->proyectos) y hábitos al final
│   ├── QuickRegisterSheet.tsx         # Acción global Registrar (+) centralizada en 4 grupos reutilizando modales existentes
│   ├── LiquidityPanel.tsx             # Panel reutilizable de liquidez independiente ARS/USD y cotización manual
│   ├── ProjectsPanel.tsx              # Panel reutilizable de Proyectos personales (CRUD, archivo y cobros vinculados)
│   ├── SecretAccessTerminal.tsx       # Terminal de acceso privado de ciencia ficción (campo único enmascarado, validación en servidor)
│   ├── AuthGatePanel.tsx              # Wrapper compatible que delega en SecretAccessTerminal
│   ├── InitialSetupModal.tsx          # Saldos independientes en Pesos (ARS), Dólares (USD) y cotización manual sin conversión forzada
│   ├── JobsPanel.tsx                  # Trabajos actuales (ubicado ANTES de Proyectos en Mi mundo, vacío al inicio, CRUD + cobros confirmados)
│   ├── LifeRpgDashboard.tsx           # Shell autenticado persistente + estado financiero único y sincronización con Supabase
│   ├── TopBar.tsx                     # Barra superior compacta con sección activa, indicadores ARS/USD y accesos rápidos
│   ├── HeroSection.tsx                # Componente legado preservado por compatibilidad
│   ├── CashFlowDeck.tsx               # Flujo de dinero personalizable: Ingresos frecuentes, cobros laborales/proyectos, Gastos variables y fijos
│   ├── DebtCard.tsx                   # Tarjeta de deuda con orden manual de prioridad (#1..#N, drag & drop, ↑/↓, teclado) y "Pagar deuda"
│   ├── AssetsPanel.tsx                # Panel de activos (bienes en USD) con alta, edición inline y eliminación
│   ├── ProgressionChart.tsx           # Gráfico Recharts lineal de 3 líneas sobre snapshots reales (estado vacío sin datos)
│   ├── MovementLog.tsx                # Historial de movimientos con fecha, tipo, concepto, importe, moneda, cuenta y filtros de visualización
│   ├── PhysicalStatusPanel.tsx        # Estado físico y hábitos personalizados (ubicado al final de Mi mundo, vacío al inicio)
│   ├── PayDebtModal.tsx               # Modal de pago de deuda multimoneda con confirmación explícita de conversión ARS→USD
│   └── QuickEventModal.tsx            # Modal multipropósito para ingresos, gastos, nuevas deudas y nuevos activos (sin presets precargados)
├── public/
│   └── sprites/chicha/                # Recursos originales pixel art independientes (bg-buenos-aires.webp + 7 sprites chicha-*.webp)
├── lib/
│   ├── navigation.ts                  # Rutas MICRO+MACRO, preservación de ?sandbox=1, compromisos próximos y filtros de visualización
│   ├── rpgLogic.ts                    # Fórmulas financieras multimoneda ARS/USD, prioridad manual de deudas, trabajos y estado vacío
│   ├── lifeRpgService.ts              # Operaciones Supabase atómicas (RPCs mvp_* / v2) y CRUD de catálogos/trabajos con bloqueo en Preview
│   ├── authGuard.ts                   # Validación de sesión propietaria (Supabase Auth + app_metadata) y guardias de escritura
│   └── serverAuth.ts                  # Solo servidor: autenticación terminal contra Supabase Auth, rate limiting fail-closed y cookies HttpOnly
├── middleware.ts                      # Cabeceras de seguridad (X-Frame-Options, nosniff, Referrer-Policy, no-store en /api/auth/*)
├── types/database.ts                  # Contratos TypeScript de las tablas de Supabase (NO renombrar columnas)
├── utils/supabase/client.ts           # Cliente Supabase (`accessToken` solo en memoria en modo estricto) y detección de modo Preview/Sandbox
├── supabase/
│   ├── schema.sql                     # Referencia SQL del esquema
│   └── proposals/                     # Propuestas SQL (`002a`, `003`, `004`, `005` y `001` aplicadas en producción V1.2; V1.3 sin cambios de esquema)
├── tests/                             # Pruebas automatizadas (Node test runner, tests/*.test.ts + fixtures aislados en tests/fixtures.ts)
├── scripts/
│   └── ci-browser-e2e.mjs             # Prueba E2E automatizada en Chrome/Chromium headless (aislada ?sandbox=1, cero secretos)
├── eslint.config.mjs                  # Configuración ESLint flat config (next/core-web-vitals + next/typescript)
└── docs/
    ├── ESTADO_ACTUAL.md               # Estado vivo del proyecto, auditoría y decisiones técnicas
    ├── ROADMAP_MICRO_MACRO.md         # Roadmap oficial V1.3 → V2.1, dependencias y reglas contables invariantes
    ├── QA_Y_PRUEBAS_AUTOMATICAS.md    # Estrategia QA, auditoría 4 agentes, escenario 14 pasos y guía de CI permanente
    ├── ci.github-workflow.yml         # Plantilla GitHub Actions CI lista para activar en `.github/workflows/ci.yml` (requiere scope `workflow` en PAT)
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
- **Estado de migraciones y seguridad (V1.2 publicada en producción + V1.3 en rama `antigravity/debt-slayer-v1.3`)**: En producción (`vgrlkblhxpzhsgscquuo`, `main` en `0269982cea5417639b30624b38b66637dc9b88a0`) ya están aplicadas `002a`, `003`, `004`, `005` y `001` con RLS estricta (`0` políticas públicas legadas `*_chicha_personal_access`), terminal privada activa, cookies `HttpOnly`, rate limiter persistente fail-closed (`503`) y partida real intacta (`1` perfil CHICHA, `7` deudas, `1` activo, `2` proyectos, `11` movimientos, `1` snapshot). **V1.3 (`antigravity/debt-slayer-v1.3`)** reorganiza la app en arquitectura **MICRO + MACRO** (`/`, `/finanzas`, `/mi-mundo`) + menú global `Registrar (+)` sobre el mismo motor financiero único y **sin cambios de esquema en Supabase**. Tarea de seguridad operativa pendiente documentada para el propietario: rotación y revocación manual de la clave privilegiada desde Supabase/Vercel (sin recuperar ni imprimir valores en código o chat). Jamás hardcodear códigos secretos ni correos en el repositorio.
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

# Pruebas unitarias focalizadas (avatar, seguridad, sandbox, motor financiero, QA V1.3)
npm test

# Prueba E2E automatizada en navegador headless aislado (requiere build previo)
npm run test:e2e

# Build de producción Next.js
npm run build

# Desarrollo local
npm run dev
```
