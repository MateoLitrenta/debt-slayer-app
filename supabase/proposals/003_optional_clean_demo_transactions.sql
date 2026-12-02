-- =============================================================================
-- SCRIPT OPCIONAL DE LIMPIEZA DE REGISTROS DEMO (NO EJECUTADO — REQUIERE AUTORIZACIÓN)
-- Archivo: supabase/proposals/003_optional_clean_demo_transactions.sql
-- Propósito:
--   Elimina ÚNICAMENTE los 9 registros de demostración auditados el 2026-12-01/02
--   (4 filas seed iniciales + 5 bajas de activos de prueba) e inicializa el saldo
--   del perfil en cero limpio para comenzar a cargar tus datos financieros reales.
--
-- SEGURIDAD:
--   Filtra por lista explícita de los 9 UUIDs de demostración auditados (nunca hace
--   TRUNCATE ni DELETE sin WHERE). Ejecutar SOLO después de hacer backup y solo si
--   aprobás explícitamente limpiar el historial demo.
-- =============================================================================

BEGIN;

DELETE FROM public.transactions
WHERE id IN (
  -- 4 registros seed iniciales (2026-12-01 23:49:28 UTC)
  '11ff9cfa-ce39-4408-832f-471e19bac1da'::uuid, -- +50 XP por SportClub (seed)
  '84aed25e-ef69-4be6-a2ec-cce4161b61dd'::uuid, -- -US$ 350 HP a Tarjeta Visa (seed)
  '37fdd4f3-4a19-4e22-919b-66b06969d95f'::uuid, -- -US$ 45 Daño recibido (seed)
  '0c12f557-9363-4d3b-aca1-bdc3e956688e'::uuid, -- +US$ 200 XP ganada freelance (seed)
  -- 5 registros de baja cuando se borraron los 5 activos seed (2026-12-02 00:39 UTC)
  'f0f5a088-9ee8-4647-b264-2c5c21ff0a76'::uuid, -- Loot removido: PC Windows Workstation
  'f28fa749-5eb7-4ff0-b6d5-0535c16c2411'::uuid, -- Loot removido: MacBook Pro M5 Pro
  '9ff13a5b-dc28-4ea4-b990-20a73fc1adb4'::uuid, -- Loot removido: Smartphone Flagship
  '626c935f-11f4-45c9-b1fc-4a72d5ef1166'::uuid, -- Loot removido: Liquidez / Fondo USD
  '13a9c849-ddcd-44d1-a831-eef15b375c32'::uuid  -- Loot removido: Epson EcoTank
);

-- Sincronizar net_worth base a 0 antes de cargar tus saldos reales (mantiene username, nivel y XP)
UPDATE public.profiles
SET net_worth = 0,
    bank_balance_usd = 0,
    cash_balance_usd = 0;

COMMIT;
