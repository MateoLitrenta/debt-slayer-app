# Estado Actual — Debt Slayer / Life RPG

**Última actualización**: Publicación MVP (Modo Prueba Diferido) — Migración Compatible `002a`, RPCs Atómicas Idempotentes y Banner de Advertencia No Privada  
**Rama de trabajo actual**: `antigravity/debt-slayer-prod-ready` (sobre `antigravity/debt-slayer-phase-1a` aprobada visualmente en `77a04e85b9152260e190602ff122c6a304a16309`)  
**Base en `main`**: `bab9144` (*Remove auth UI & add interactive Framer Motion Chicha avatar*)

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

- **SVG pixel-grid por capas (`crispEdges`) + Framer Motion** en lugar de imagen estática o sprite raster único: garantiza nitidez pixel art en cualquier resolución (320px–1440px+), permite animar cabeza, parpadeo, expresiones, torso, brazos y piernas por separado, y facilita agregar futuras vestimentas, accesorios y escenarios sin reconstruir el personaje.
- **Fórmulas financieras sin alterar**: se conserva exactamente `(Activos + Ingresos) - (Deudas + Gastos)` y los nombres internos de columnas/tablas de Supabase.
- **Node 24 native test runner (`node --test`)**: cero dependencias pesadas adicionales para pruebas unitarias rápidas.

---

## 4. Problemas conocidos y pendientes

1. **Seguridad RLS en Supabase (validada en PostgreSQL aislado, lista para autorización de ejecución en producción)**:
   - Probada end-to-end en una instancia PostgreSQL aislada (`PGlite`): migración de registros intacta, `ON DELETE RESTRICT`, rechazo `20/20` a `anon`, rechazo a otra cuenta autenticada (incluso intentando spoofing de `user_metadata`), y CRUD exclusivo del propietario + `WITH CHECK`.
   - Contención de emergencia lista en [supabase/proposals/000_emergency_containment.sql](../supabase/proposals/000_emergency_containment.sql) y procedimiento exacto de publicación coordinada (Vercel + Supabase) en [docs/SEGURIDAD_SUPABASE_AUTH_RLS.md](./SEGURIDAD_SUPABASE_AUTH_RLS.md).
2. **Motor financiero (especificación de Fase 2 documentada, fórmulas actuales intactas)**:
   - Ver [docs/AUDITORIA_MOTOR_FINANCIERO.md](./AUDITORIA_MOTOR_FINANCIERO.md) para la corrección planificada de doble contabilización, caja/liquidez, corte en 80 filas y snapshots históricos reales.
3. **Limpieza opcional de movimientos de seed en `transactions`**: Hay 4 filas seed mezcladas con 5 `asset_removed` en producción; requiere decisión explícita del propietario.

---

## 5. Próximos pasos sugeridos (Fase 1B / Fase 2)

1. Con aprobación explícita del propietario, ejecutar el procedimiento de cierre de seguridad en producción (`Supabase Auth` + `001_harden_rls_and_migrate_owner.sql` + `NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH=true`).
2. Implementar el nuevo motor financiero de partida doble limpia (Patrimonio neto vs. Dinero disponible vs. Flujo mensual + tabla `financial_snapshots`).
3. Agregar evoluciones visuales desbloqueables para CHICHA y nuevos escenarios porteños vinculados a hitos financieros reales.
4. Agregar workflow de CI en GitHub Actions (`npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`).
