# Estado Actual — Debt Slayer / Life RPG

**Última actualización**: Fase 1A — Avatar Interactivo CHICHA y Reorganización del Dashboard  
**Rama de trabajo actual**: `antigravity/debt-slayer-phase-1a`  
**Último commit de código validado en rama**: `c907de3` (sobre `main` en `bab9144`)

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

### Validaciones reales ejecutadas (Fase 1A)
- `npx tsc --noEmit`: 0 errores.
- `npm test` (`node --test tests/phase1a.test.ts`): 5/5 pruebas aprobadas.
- `npm run build`: build de producción completado sin errores (`/` prerenderizado + `First Load JS` 358 kB).
- `npm run lint`: bloqueado por falta de configuración previa de ESLint (`next lint` solicita configuración interactiva); documentado como pendiente.
- **Navegador real (Google Chrome headless contra build de producción en `?sandbox=1`)**:
  - Viewports validados: `320px`, `390px`, `768px`, `1280px`, `1440px` — `0` desbordes horizontales (`scrollWidth <= innerWidth` en todos).
  - Errores de consola y excepciones en página: `0` (se detectó y corrigió un mismatch de hidratación SSR/CSR causado por timestamps dinámicos en el snapshot sintético).
  - Interacciones validadas: clic/toque sobre CHICHA (`Celebrando`), conmutación manual de los 6 estados (`idle`, `happy`, `focused`, `worried`, `celebrating`, `levelUp`), registro de cobro sintético con `0` requests a `supabase.co`.
  - Integridad de base de producción (`vgrlkblhxpzhsgscquuo`): confirmada idéntica en modo solo lectura (`profiles: 1`, `assets: 0`, `debts: 0`, `physical_stats: 1`, `transactions: 9`).

---

## 3. Decisiones técnicas clave

- **SVG pixel-grid por capas (`crispEdges`) + Framer Motion** en lugar de imagen estática o sprite raster único: garantiza nitidez pixel art en cualquier resolución (320px–1440px+), permite animar cabeza, parpadeo, expresiones, torso, brazos y piernas por separado, y facilita agregar futuras vestimentas, accesorios y escenarios sin reconstruir el personaje.
- **Fórmulas financieras sin alterar**: se conserva exactamente `(Activos + Ingresos) - (Deudas + Gastos)` y los nombres internos de columnas/tablas de Supabase.
- **Node 24 native test runner (`node --test`)**: cero dependencias pesadas adicionales para pruebas unitarias rápidas.

---

## 4. Problemas conocidos y pendientes

1. **Seguridad RLS en Supabase**: Requiere autorización del propietario para retirar las políticas `*_chicha_personal_access` y pasar a acceso autenticado/server-side seguro.
2. **Limpieza opcional de movimientos de seed en `transactions`**: Hay 4 filas seed mezcladas con 5 `asset_removed` en producción; requiere decisión explícita del propietario.
3. **Configuración formal de ESLint**: Pendiente migrar `next lint` a `eslint.config.mjs` (ESLint CLI).
4. **Ajuste fino con caricatura adjunta**: Si el propietario comparte la imagen de referencia de CHICHA en una próxima iteración, se pueden afinar píxeles faciales o paleta directamente en `ChichaCharacterRig.tsx` sin tocar el resto del sistema.

---

## 5. Próximos pasos sugeridos (Fase 1B / Fase 2)

1. Cerrar la brecha de seguridad RLS mediante API Routes protegidas en servidor o autenticación privada de un clic sin fricción.
2. Permitir limpieza guiada de registros demo vs reales en Supabase.
3. Evolución visual progresiva de CHICHA (desbloqueo de vestimenta, accesorios y mejoras de escenario basadas en hitos financieros reales aprobados por el usuario).
4. Configuración de ESLint v9 flat config + CI en GitHub Actions.
