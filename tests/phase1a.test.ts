import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { CHICHA_ALL_STATES, CHICHA_STATE_META } from '../components/chicha/types.ts'
import {
  applyXpProgression,
  computeLifeMetrics,
  deriveChichaState,
  getXpToNextLevel,
} from '../lib/rpgLogic.ts'
import { createTestFinancialSnapshot } from './fixtures.ts'

test('computeLifeMetrics calcula el patrimonio neto real sin doble conteo (liquidez + activos - deudas)', () => {
  const snapshot = createTestFinancialSnapshot()
  const m = computeLifeMetrics(
    snapshot.assets,
    snapshot.debts,
    snapshot.monthlyTransactions,
    {
      bankBalanceUsd: snapshot.profile.bank_balance_usd,
      cashBalanceUsd: snapshot.profile.cash_balance_usd,
    },
    '2026-12-01T21:40:00.000-03:00',
  )

  // Liquidez: Banco 196 + Efectivo 80 = 276
  // Activos: 3200 + 1650 + 320 + 850 = 6020
  // Deudas pendientes: (3200-1100) + (5300-800) = 2100 + 4500 = 6600
  // Patrimonio neto = 276 + 6020 - 6600 = -304 (sin sumar ingresos ni restar gastos dos veces)
  assert.equal(m.totalLiquidity, 276)
  assert.equal(m.availableMoney, 276)
  assert.equal(m.totalAssets, 6020)
  assert.equal(m.totalDebt, 6600)
  assert.equal(m.netWorth, 276 + 6020 - 6600)
  // Flujo del mes (excluye initial_balance = 350, incluye solo ingreso real = 300 y gasto real = 24)
  assert.equal(m.monthlyIncome, 300)
  assert.equal(m.monthlyExpenses, 24)
  assert.equal(m.monthlyNetFlow, 276)
})

test('applyXpProgression acumula experiencia y sube de nivel correctamente', () => {
  const firstThreshold = getXpToNextLevel(1)
  assert.equal(firstThreshold, 1000)

  const step1 = applyXpProgression(1, 250, 300)
  assert.equal(step1.level, 1)
  assert.equal(step1.xp, 550)
  assert.equal(step1.leveledUp, false)

  const step2 = applyXpProgression(1, 800, 350)
  assert.equal(step2.level, 2)
  assert.equal(step2.xp, 150)
  assert.equal(step2.leveledUp, true)
})

test('CHICHA soporta los 6 estados requeridos y transiciones consistentes', () => {
  assert.deepEqual(CHICHA_ALL_STATES, [
    'idle',
    'happy',
    'focused',
    'worried',
    'celebrating',
    'levelUp',
  ])

  for (const state of CHICHA_ALL_STATES) {
    assert.ok(CHICHA_STATE_META[state].label.length > 0)
    assert.ok(CHICHA_STATE_META[state].caption.length > 0)
  }

  assert.equal(deriveChichaState({ netWorth: 1200, financialHealth: 80 }), 'idle')
  assert.equal(deriveChichaState({ netWorth: 6500, financialHealth: 90 }), 'happy')
  assert.equal(deriveChichaState({ netWorth: -300, financialHealth: 75 }), 'focused')
  assert.equal(deriveChichaState({ netWorth: 1000, financialHealth: 30 }), 'worried')
  assert.equal(
    deriveChichaState({ netWorth: 1000, financialHealth: 80, recentEvent: 'positive' }),
    'celebrating',
  )
  assert.equal(
    deriveChichaState({ netWorth: 1000, financialHealth: 80, recentEvent: 'levelUp' }),
    'levelUp',
  )
})

test('La UI reemplaza la terminología de videojuego legada por términos financieros reales', () => {
  const bannedUiPhrases = [
    'Jefes Activos',
    'Nuevo Jefe',
    'Agregar Loot',
    'Atacar (Registrar Pago)',
    'Historial de Batalla',
    'Battle Log',
    'Net Worth',
    'Cash Flow',
    'BOSS SLAIN',
    'Ejecutar golpe',
    'Golpe ejecutado',
  ]

  const dirs = ['app', 'components']
  const files: string[] = []

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name.endsWith('.tsx')) files.push(full)
    }
  }

  for (const d of dirs) walk(path.resolve(process.cwd(), d))
  assert.ok(files.length >= 10, 'Debería escanear todos los componentes TSX')

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8')
    for (const phrase of bannedUiPhrases) {
      assert.equal(
        content.includes(phrase),
        false,
        `Terminología legada "${phrase}" encontrada en ${path.relative(process.cwd(), file)}`,
      )
    }
  }
})

test('Estado físico y hábitos se ubica completamente al final de Mi mundo (MACRO)', () => {
  const miMundoPath = path.resolve(process.cwd(), 'components/views/MiMundoView.tsx')
  const content = fs.readFileSync(miMundoPath, 'utf8')

  const chichaPos = content.indexOf('<ChichaStage')
  const chartPos = content.indexOf('<ProgressionChart')
  const debtPos = content.indexOf('<DebtCard')
  const assetsPos = content.indexOf('<AssetsPanel')
  const jobsPos = content.indexOf('<JobsPanel')
  const projectsPos = content.indexOf('<ProjectsPanel')
  const physicalPos = content.indexOf('<PhysicalStatusPanel')

  assert.ok(chichaPos > 0 && chartPos > chichaPos)
  assert.ok(debtPos > chartPos && assetsPos > debtPos)
  assert.ok(jobsPos > assetsPos && projectsPos > jobsPos)
  assert.ok(
    physicalPos > projectsPos,
    'PhysicalStatusPanel debe renderizarse al final de MiMundoView, después de finanzas, deudas, activos y carrera',
  )
})
