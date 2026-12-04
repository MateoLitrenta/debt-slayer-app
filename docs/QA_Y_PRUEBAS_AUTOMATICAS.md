# Guía de QA y Pruebas Automatizadas — Debt Slayer

Documento operativo para repetir la validación completa de Debt Slayer en cualquier iteración futura (**V1.3 → V2.1**) sin depender de pruebas manuales ni tocar la base de producción.

---

## 1. Integración Continua (GitHub Actions)

La definición del workflow está lista y validada en [`docs/ci.github-workflow.yml`](./ci.github-workflow.yml) (para activarlo en GitHub Actions, mover o copiar a `.github/workflows/ci.yml` desde GitHub UI o con un PAT que tenga el permiso `workflow`). Ejecuta automáticamente en cada `push` y `pull_request` contra `main` usando exclusivamente un entorno sintético aislado (`NEXT_PUBLIC_VERCEL_ENV=preview`, cero secretos y cero conexiones a Supabase de producción):

1. `npm ci` — instalación determinística de dependencias.
2. `npm run lint` — ESLint (`next/core-web-vitals` + `next/typescript`), 0 errores y 0 advertencias.
3. `npx tsc --noEmit` — verificación estricta de tipos TypeScript.
4. `npm test` — pruebas unitarias y de integración con el test runner nativo de Node (`tests/*.test.ts`).
5. `npm run build` — compilación de producción de Next.js App Router (`/`, `/finanzas`, `/mi-mundo` y `/api/auth/*`).
6. **Auditoría de bundle cliente**: escaneo de `.next/static/` asegurando ausencia de `DEBT_SLAYER_OWNER_EMAIL`, `SUPABASE_SERVICE_ROLE_KEY`, `ds_auth_refresh`, `AUTH_RATE_LIMIT_PEPPER` o `service_role`.
7. `node scripts/ci-browser-e2e.mjs` — ejecución real en Chrome/Chromium headless contra el build compilado en `?sandbox=1` (verificando estado vacío, partida doble MICRO + MACRO, filtros, selector de deudas, navegación + Atrás/Adelante, responsive `320`/`390`/`1440` px, cierre por `Escape`, `0` errores JS y `0` llamadas a `supabase.co`).

---

## 2. Cómo repetir las validaciones localmente

```bash
# 1. Validación estática, tipos y pruebas unitarias/integración
npm run lint
npx tsc --noEmit
npm test

# 2. Build de producción y auditoría de secretos en cliente
npm run build
grep -rn "DEBT_SLAYER_OWNER_EMAIL\|SUPABASE_SERVICE_ROLE_KEY\|ds_auth_refresh\|service_role" .next/static/ || echo "OK: 0 secretos"

# 3. Prueba E2E en navegador real (requiere build previo; 100% aislada en ?sandbox=1)
npm run test:e2e
```

---

## 3. Cobertura de pruebas automatizadas (`tests/*.test.ts`)

| Archivo | Qué valida |
| :--- | :--- |
| `tests/phase1a.test.ts` | Fórmulas de patrimonio neto sin doble conteo, XP/niveles, 6 estados de CHICHA, terminología financiera real y ubicación de `PhysicalStatusPanel` al final de `Mi mundo`. |
| `tests/clean-start.test.ts` | Partida vacía desde cero (`NULL` vs `0`), cero presets o nombres personales hardcodeados en runtime y contratos de `003`/`004`. |
| `tests/financial-engine-mvp.test.ts` | Partida doble (pago de deuda `Δ Patrimonio = 0`, compra de activo vs preexistente, gasto con tarjeta sin descontar efectivo), saldos iniciales excluidos del flujo mensual y snapshots reales sin interpolación. |
| `tests/security-and-avatar.test.ts` | `AuthGuard`, bloqueo de Preview/Sandbox, políticas RLS estrictas en `001`, sprites de CHICHA y rollback seguro. |
| `tests/v12-features.test.ts` | Rate limiter persistente fail-closed (`503`), cabeceras IP confiables de Vercel, CSRF/Origin (`403`), cero `refreshToken` en JSON, prioridad manual de deudas, liquidez independiente ARS/USD y módulo Trabajos actuales. |
| `tests/v13-micro-macro.test.ts` | Resolución de rutas y preservación de `?sandbox=1`, filtros de visualización (excluyendo activos de Ingresos/Gastos), cálculo calendario exacto (meses de 28/29/30/31 días, febrero y bisiestos), distinción *Previsto* vs *Pendiente real*, integración MICRO + MACRO y selector de deudas en `QuickRegisterSheet`. |
