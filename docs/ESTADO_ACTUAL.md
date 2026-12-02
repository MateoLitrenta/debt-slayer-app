# Estado Actual — Debt Slayer / Life RPG

**Última actualización**: Fase 1A.1 — Auditoría de Seguridad, Motor Financiero y Estabilización (pendiente caricatura adjunta para revisión visual de CHICHA)  
**Rama de trabajo actual**: `antigravity/debt-slayer-phase-1a`  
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

## 2. Funcionalidades implementadas (hasta Fase 1A)

1. **Avatar interactivo CHICHA en pixel art cyberpunk por capas** (`components/chicha/`):
   - Escenario nocturno de Buenos Aires independiente (`BuenosAiresScene.tsx`): skyline con Obelisco, edificios porteños oscuros, neones azules/violetas/magenta, lluvia animada y reflejos en asfalto mojado.
   - Rig anatómico por capas en SVG `crispEdges` (`ChichaCharacterRig.tsx`): cabeza, peinado oscuro, barba y bigote, ojos con parpadeo y 6 expresiones, buzo negro con capucha, pantalones cargo oscuros, zapatillas urbanas y slot de accesorios.
   - Estados soportados: `idle`, `happy`, `focused`, `worried`, `celebrating`, `levelUp`.
   - Animaciones con Framer Motion respetando `prefers-reduced-motion`: respiración natural, parpadeo, micro-movimientos de cabeza y cuerpo, reacción al clic/toque, celebración y transiciones fluidas.
2. **Terminología financiera real en español de Argentina**:
   - Reemplazo integral de jerga gamer (*Jefe/Boss* → *Deuda*, *Atacar* → *Pagar deuda*, *Loot* → *Activos*, *Battle Log* → *Historial de movimientos*, *Cash Flow* → *Flujo de dinero*, *Net Worth* → *Patrimonio neto*, *HP* → *Salud financiera*, *XP* → *Experiencia*, *LVL* → *Nivel*).
3. **Reorganización del dashboard**:
   - Prioridad estrictamente financiera: (1) CHICHA y progresión, (2) Dinero disponible y patrimonio neto, (3) Ingresos y gastos, (4) Deudas, (5) Activos, (6) Evolución financiera, (7) Historial de movimientos, (8) **Estado físico y hábitos al final** con menor protagonismo visual.
4. **Aislamiento de Preview / Sandbox**:
   - En entornos Vercel Preview (`NEXT_PUBLIC_VERCEL_ENV === 'preview'`) o con `?sandbox=1`, el dashboard funciona en modo sintético aislado sin escribir en Supabase de producción, e incluye un selector discreto para probar los 6 estados de CHICHA.
5. **Pruebas automatizadas focalizadas** (`tests/phase1a.test.ts`):
   - Validación de fórmulas financieras, progresión de niveles/experiencia, estados del avatar, ordenamiento de secciones y ausencia de terminología legada (`5/5` en verde).

### Validaciones reales ejecutadas (Fase 1A + Fase 1A.1)
- `npm run lint` (`eslint .` con `eslint.config.mjs`): **0 errores, 0 advertencias**.
- `npx tsc --noEmit`: **0 errores**.
- `npm test` (`node --test tests/*.test.ts`): **11/11 pruebas aprobadas** (`phase1a.test.ts` + `security-and-avatar.test.ts`).
- `npm run build`: build de producción completado sin errores (`/` prerenderizado + `First Load JS` 360 kB).
- **Navegador real (Google Chrome headless contra build de producción en `?sandbox=1`)**:
  - Viewports validados: `320px`, `390px`, `768px`, `1280px`, `1440px` — `0` desbordes horizontales (`scrollWidth <= innerWidth` en todos).
  - Errores de consola y excepciones en página: `0` (corregido el mismatch de hidratación SSR/CSR en el snapshot sintético).
  - Interacciones validadas: clic/toque sobre CHICHA (`Celebrando`), conmutación manual de los 6 estados (`idle`, `happy`, `focused`, `worried`, `celebrating`, `levelUp`), registro de cobro sintético con `0` requests a `supabase.co`.
  - Integridad de base de producción (`vgrlkblhxpzhsgscquuo`): confirmada idéntica en modo solo lectura (`profiles: 1`, `assets: 0`, `debts: 0`, `physical_stats: 1`, `transactions: 9`).
- **Avances de Fase 1A.1 agregados**:
  - Auditoría de seguridad y solución completa Supabase Auth + RLS documentada en [docs/SEGURIDAD_SUPABASE_AUTH_RLS.md](./SEGURIDAD_SUPABASE_AUTH_RLS.md), scripts SQL propuestos en [supabase/proposals/001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) y [supabase/proposals/001_rollback_plan.sql](../supabase/proposals/001_rollback_plan.sql), más `lib/authGuard.ts` y `components/AuthGatePanel.tsx` listos para activar tras aprobación.
  - Auditoría del motor financiero (sin modificar fórmulas) documentada en [docs/AUDITORIA_MOTOR_FINANCIERO.md](./AUDITORIA_MOTOR_FINANCIERO.md).
  - ESLint v9 flat config configurado (`eslint.config.mjs`) y suite ampliada a 11 tests.

---

## 3. Decisiones técnicas clave

- **SVG pixel-grid por capas (`crispEdges`) + Framer Motion** en lugar de imagen estática o sprite raster único: garantiza nitidez pixel art en cualquier resolución (320px–1440px+), permite animar cabeza, parpadeo, expresiones, torso, brazos y piernas por separado, y facilita agregar futuras vestimentas, accesorios y escenarios sin reconstruir el personaje.
- **Fórmulas financieras sin alterar**: se conserva exactamente `(Activos + Ingresos) - (Deudas + Gastos)` y los nombres internos de columnas/tablas de Supabase.
- **Node 24 native test runner (`node --test`)**: cero dependencias pesadas adicionales para pruebas unitarias rápidas.

---

## 4. Problemas conocidos y pendientes

1. **Caricatura original de CHICHA pendiente de recepción (bloqueo para Fase 1A.1 puntos 1 y 2)**: El mensaje de Fase 1A.1 no incluyó ningún archivo de imagen adjunto en el payload; ni bien el propietario comparta la imagen (por chat o guardada en el repo), se realizará el rediseño de alta fidelidad (mayor resolución o sprites por capas) y la comparación visual lado a lado + video corto.
2. **Seguridad RLS en Supabase (pendiente de aprobación para ejecutar)**: Propuesta lista en [docs/SEGURIDAD_SUPABASE_AUTH_RLS.md](./SEGURIDAD_SUPABASE_AUTH_RLS.md) y [supabase/proposals/001_harden_rls_and_migrate_owner.sql](../supabase/proposals/001_harden_rls_and_migrate_owner.sql) sin ejecutar en producción hasta aprobación explícita.
3. **Riesgo de doble contabilización en el motor financiero (documentado, sin modificar fórmulas todavía)**: Ver [docs/AUDITORIA_MOTOR_FINANCIERO.md](./AUDITORIA_MOTOR_FINANCIERO.md) para la separación recomendada entre Patrimonio neto (stock), Dinero disponible (liquidez) y Flujo de dinero (período).
4. **Limpieza opcional de movimientos de seed en `transactions`**: Hay 4 filas seed mezcladas con 5 `asset_removed` en producción; requiere decisión explícita del propietario.

---

## 5. Próximos pasos sugeridos (cierre de Fase 1A.1 / Fase 1B)

1. Recibir la caricatura de referencia y actualizar CHICHA + escenario con fidelidad máxima, capturas comparativas y video corto de las 6 animaciones e interacciones.
2. Ejecutar con aprobación explícita del propietario el procedimiento de cierre RLS con Supabase Auth + sesión persistente (`001_harden_rls_and_migrate_owner.sql`).
3. Aprobar y aplicar el modelo contable de partida doble limpia (Patrimonio neto vs. Dinero disponible vs. Flujo mensual) y eliminar el límite de 80 filas en los totales.
4. Agregar workflow de CI en GitHub Actions ejecutando `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build`.
