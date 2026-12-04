/**
 * Prueba E2E automatizada en navegador real (Chrome/Chromium headless vía CDP).
 * Ejecuta exclusivamente en modo aislado (`?sandbox=1`) con datos sintéticos:
 * - CERO credenciales ni secretos.
 * - CERO conexiones a Supabase de producción.
 * - Compatible con GitHub Actions (`ubuntu-latest`) y macOS local.
 */
import assert from 'node:assert/strict'
import { execSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const ROOT = process.cwd()
const NEXT_PORT = Number(process.env.CI_E2E_PORT ?? 3135)
const CDP_PORT = Number(process.env.CI_CDP_PORT ?? 0)
const CHROME_STARTUP_TIMEOUT_MS = 60_000
const chromeProfile = mkdtempSync(path.join(tmpdir(), 'debt-slayer-ci-chrome-'))
const BASE_URL = `http://127.0.0.1:${NEXT_PORT}`

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ].filter(Boolean)

  for (const bin of candidates) {
    if (existsSync(bin)) return bin
  }

  for (const cmd of ['google-chrome', 'chromium', 'chromium-browser']) {
    try {
      const resolved = execSync(`which ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'], timeout: 2000 })
        .toString()
        .trim()
      if (resolved) return resolved
    } catch {
      // continue
    }
  }
  throw new Error('No se encontró ejecutable de Chrome/Chromium para la prueba E2E de navegador.')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const CHROME = findChromeBinary()

// Own process groups on macOS/Linux so Next and Chrome descendants cannot keep CI alive.
const useProcessGroups = process.platform !== 'win32'
let nextProc = null
let chrome = null

function signalProcessTree(child, signal) {
  if (!child?.pid) return
  try {
    if (useProcessGroups) process.kill(-child.pid, signal)
    else child.kill(signal)
  } catch (err) {
    if (err.code !== 'ESRCH') console.error('Cleanup:', err.message)
  }
}

function stopProcessTrees(signal) {
  signalProcessTree(chrome, signal)
  signalProcessTree(nextProc, signal)
}

const watchdog = setTimeout(() => {
  console.error('CI_BROWSER_E2E_TIMEOUT: global deadline (180 seconds)')
  stopProcessTrees('SIGKILL')
  process.exit(1)
}, 180_000)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopProcessTrees('SIGKILL')
    process.exit(1)
  })
}

function launchChildren() {
  nextProc = spawn(
    process.execPath,
    [path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(NEXT_PORT), '-H', '127.0.0.1'],
    {
      cwd: ROOT,
      env: { ...process.env, NODE_ENV: 'production' },
      detached: useProcessGroups,
      stdio: ['ignore', 'inherit', 'inherit'],
    },
  )
  chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--no-proxy-server',
      '--remote-debugging-address=127.0.0.1',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${chromeProfile}`,
      'about:blank',
    ],
    { detached: useProcessGroups, stdio: ['ignore', 'inherit', 'inherit'] },
  )
  for (const [name, child] of [['Next', nextProc], ['Chrome', chrome]]) {
    child.on('error', (err) => console.error(name, 'spawn error:', err.message))
    child.on('exit', (code, signal) => console.log(name, 'exit:', code, signal))
  }
}

async function waitForUrl(url) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2500) })
      if (r.status === 200) return
    } catch {}
    await sleep(250)
  }
  throw new Error(`Timeout esperando ${url}`)
}

async function waitForChrome() {
  const deadline = Date.now() + CHROME_STARTUP_TIMEOUT_MS
  let lastError = 'DevTools endpoint not published yet'
  while (Date.now() < deadline) {
    if (chrome?.exitCode !== null || chrome?.signalCode !== null) {
      throw new Error(`Chrome exited before CDP startup (code=${chrome?.exitCode}, signal=${chrome?.signalCode})`)
    }
    try {
      // When launched with port 0, Chromium publishes the assigned port here.
      // A unique profile prevents stale sockets and collisions with other processes.
      const port = CDP_PORT || Number(readFileSync(path.join(chromeProfile, 'DevToolsActivePort'), 'utf8').split(/\r?\n/)[0])
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('Invalid DevTools port')
      }
      const endpoint = `http://127.0.0.1:${port}`
      const res = await fetch(`${endpoint}/json/list`, { signal: AbortSignal.timeout(2500) })
      if (!res.ok) throw new Error(`DevTools HTTP ${res.status}`)
      const list = await res.json()
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) {
        console.log('CI_BROWSER_E2E: Chrome CDP ready on port', port)
        return page.webSocketDebuggerUrl
      }
      lastError = 'No debuggable page in DevTools target list'
    } catch (err) {
      lastError = err.message
    }
    await sleep(500)
  }
  throw new Error(`Chrome CDP no respondió en ${CHROME_STARTUP_TIMEOUT_MS / 1000}s: ${lastError}`)
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let idCounter = 1
    const pending = new Map()
    const listeners = new Map()
    const failPending = (err) => {
      for (const { rej, timer } of pending.values()) {
        clearTimeout(timer)
        rej(err)
      }
      pending.clear()
    }
    const connectTimer = setTimeout(() => {
      reject(new Error('Timeout connecting to Chrome CDP'))
      ws.close()
    }, 10_000)

    ws.addEventListener('open', () => {
      clearTimeout(connectTimer)
      resolve({
        send(method, params = {}) {
          const id = idCounter++
          return new Promise((res, rej) => {
            if (ws.readyState !== WebSocket.OPEN) {
              rej(new Error(`CDP closed before ${method}`))
              return
            }
            const timer = setTimeout(() => {
              pending.delete(id)
              rej(new Error(`CDP timeout: ${method}`))
            }, 10_000)
            pending.set(id, { res, rej, timer })
            try {
              ws.send(JSON.stringify({ id, method, params }))
            } catch (err) {
              clearTimeout(timer)
              pending.delete(id)
              rej(err)
            }
          })
        },
        on(method, cb) {
          if (!listeners.has(method)) listeners.set(method, [])
          listeners.get(method).push(cb)
        },
        close() {
          failPending(new Error('CDP client closed'))
          ws.close()
        },
      })
    })
    ws.addEventListener('error', () => {
      clearTimeout(connectTimer)
      const err = new Error('Chrome CDP WebSocket error')
      failPending(err)
      reject(err)
    })
    ws.addEventListener('close', () => {
      clearTimeout(connectTimer)
      const err = new Error('Chrome CDP WebSocket closed')
      failPending(err)
      reject(err)
    })
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data)
      if (msg.id && pending.has(msg.id)) {
        const { res, rej, timer } = pending.get(msg.id)
        clearTimeout(timer)
        pending.delete(msg.id)
        if (msg.error) rej(new Error(msg.error.message))
        else res(msg.result)
      } else if (msg.method && listeners.has(msg.method)) {
        for (const cb of listeners.get(msg.method)) cb(msg.params)
      }
    })
  })
}

async function evalJs(cdp, body) {
  const res = await cdp.send('Runtime.evaluate', {
    expression: `(async () => { ${body} })()`,
    awaitPromise: true,
    returnByValue: true,
  })
  if (res.exceptionDetails) {
    throw new Error(`JS error: ${res.exceptionDetails.text ?? JSON.stringify(res.exceptionDetails)}`)
  }
  return res.result?.value
}

async function clickTestId(cdp, testId) {
  const ok = await evalJs(
    cdp,
    `
    const el = document.querySelector('[data-testid="${testId}"]');
    if (!el) return false;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.click();
    return true;
    `,
  )
  assert.equal(ok, true, `Elemento [data-testid="${testId}"] no encontrado`)
  await sleep(320)
}

async function fillQuickModal(cdp, amountVal, labelVal) {
  const ok = await evalJs(
    cdp,
    `
    const form = document.querySelector('div[role="dialog"] form, .fixed form');
    if (!form) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    const inputs = Array.from(form.querySelectorAll('input'));
    const amountInput = inputs.find((i) => i.inputMode === 'numeric' || i.inputMode === 'decimal' || i.type === 'number');
    const textInput = inputs.find((i) => i !== amountInput && i.type === 'text' && !i.inputMode);
    if (amountInput) {
      setter.call(amountInput, ${JSON.stringify(String(amountVal))});
      amountInput.dispatchEvent(new Event('input', { bubbles: true }));
      amountInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (textInput && ${JSON.stringify(Boolean(labelVal))}) {
      setter.call(textInput, ${JSON.stringify(String(labelVal))});
      textInput.dispatchEvent(new Event('input', { bubbles: true }));
      textInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return Boolean(amountInput);
    `,
  )
  assert.equal(ok, true, 'Inputs del modal no encontrados')
  await sleep(120)
}

async function submitOpenModal(cdp) {
  const ok = await evalJs(
    cdp,
    `
    const submits = Array.from(document.querySelectorAll('form button[type="submit"]')).filter((b) => !b.disabled);
    const target = submits[submits.length - 1];
    if (!target) return false;
    target.click();
    return true;
    `,
  )
  assert.equal(ok, true, 'Botón submit del modal no encontrado o deshabilitado')
  await sleep(420)
}

let cdp = null
let exitCode = 1
try {
  console.log('CI_BROWSER_E2E_START: launching isolated Next and Chrome')
  console.log('CI_BROWSER_E2E: Chrome binary:', CHROME)
  launchChildren()
  await waitForUrl(BASE_URL)
  const wsUrl = await waitForChrome()
  cdp = await createCdpClient(wsUrl)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')

  const consoleErrors = []
  const supabaseRequests = []
  cdp.on('Runtime.exceptionThrown', (ev) => {
    consoleErrors.push(ev.exceptionDetails?.text ?? 'exception')
  })
  cdp.on('Network.requestWillBeSent', (ev) => {
    if (ev.request?.url?.includes('supabase.co')) {
      supabaseRequests.push(ev.request.url)
    }
  })

  console.log('CI_BROWSER_E2E: verifying empty state')
  // 1. Estado vacío inicial en 1440x900
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await cdp.send('Page.navigate', { url: `${BASE_URL}/?sandbox=1` })
  await sleep(900)
  await evalJs(cdp, `window.localStorage.removeItem('debt_slayer_sandbox_v1');`)
  await cdp.send('Page.reload')
  await sleep(900)

  const emptyCheck = await evalJs(
    cdp,
    `return {
      ars: document.querySelector('[data-testid="inicio-kpi-ars"]')?.textContent?.trim(),
      usd: document.querySelector('[data-testid="inicio-kpi-usd"]')?.textContent?.trim(),
      nw: document.querySelector('[data-testid="inicio-kpi-networth"]')?.textContent?.trim(),
    }`,
  )
  assert.equal(emptyCheck.ars, 'Sin registrar')
  assert.equal(emptyCheck.usd, 'Sin registrar')
  assert.equal(emptyCheck.nw, 'Sin registrar')

  console.log('CI_BROWSER_E2E: verifying transactions and debt operations')
  // 2. Registrar saldos iniciales + ingreso + gasto + 2 deudas + pago deuda #2 desde Registrar (+) + compra activo
  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-balances')
  await evalJs(
    cdp,
    `
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    const setByTestId = (tid, val) => {
      const el = document.querySelector('[data-testid="' + tid + '"]');
      if (el) {
        setter.call(el, String(val));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    setByTestId('setup-bank-ars', '600000');
    setByTestId('setup-cash-ars', '0');
    setByTestId('setup-bank-usd', '1000');
    setByTestId('setup-cash-usd', '200');
    setByTestId('setup-usd-ars-rate', '1200');
    `,
  )
  await clickTestId(cdp, 'setup-save-btn')
  await sleep(450)

  // Ingreso +500 USD en Banco
  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-income')
  await fillQuickModal(cdp, 500, 'Ingreso CI')
  await submitOpenModal(cdp)

  // Gasto -100 USD desde Banco
  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-expense')
  await fillQuickModal(cdp, 100, 'Gasto CI')
  await submitOpenModal(cdp)

  // 2 deudas (400 y 200)
  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-debt')
  await fillQuickModal(cdp, 400, 'Deuda CI Uno')
  await submitOpenModal(cdp)

  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-debt')
  await fillQuickModal(cdp, 200, 'Deuda CI Dos')
  await submitOpenModal(cdp)

  // Elegir explícitamente deuda #2 desde QuickRegisterSheet y pagar US$ 50
  await clickTestId(cdp, 'desktop-register-btn')
  const secondDebtSelected = await evalJs(
    cdp,
    `
    const sel = document.querySelector('[data-testid="register-debt-select"]');
    if (!sel || sel.options.length < 2) return false;
    sel.value = sel.options[1].value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
    `,
  )
  assert.equal(secondDebtSelected, true, 'El selector rápido de deudas debe permitir elegir la segunda deuda')
  await sleep(150)
  await clickTestId(cdp, 'register-action-pay-debt')
  await fillQuickModal(cdp, 50, '')
  await submitOpenModal(cdp)

  // Compra de activo US$ 300 desde Banco (Δ Patrimonio = 0)
  await clickTestId(cdp, 'desktop-register-btn')
  await clickTestId(cdp, 'register-action-asset-buy')
  await fillQuickModal(cdp, 300, 'Equipo CI')
  await submitOpenModal(cdp)

  console.log('CI_BROWSER_E2E: verifying balances and net worth')
  // Navegar Inicio -> Finanzas -> Mi mundo y comprobar saldos esperados:
  // ARS: 600.000 (USD eq: 500)
  // USD: 1000 + 200 + 500 - 100 - 50 - 300 = 1250
  // Consolidado: 1750, Activos: 300, Deudas: 550 -> Patrimonio neto = 1750 + 300 - 550 = +1500
  await clickTestId(cdp, 'nav-desktop-finanzas')
  const finKpis = await evalJs(
    cdp,
    `return {
      ars: document.querySelector('[data-testid="liquidity-ars-total"]')?.textContent?.trim(),
      usd: document.querySelector('[data-testid="liquidity-usd-total"]')?.textContent?.trim(),
      consolidated: document.querySelector('[data-testid="liquidity-consolidated-usd"]')?.textContent?.trim(),
    }`,
  )
  assert.equal(finKpis.ars, '+$ 600.000')
  assert.equal(finKpis.usd, '+US$ 1.250')
  assert.equal(finKpis.consolidated, '+US$ 1.750')

  // Verificar filtro Ingresos excluye Equipo CI (asset_added)
  await clickTestId(cdp, 'movement-filter-type-income')
  const incomeListText = await evalJs(
    cdp,
    `return document.querySelector('[data-testid="movement-log-section"]')?.textContent ?? ''`,
  )
  assert.equal(incomeListText.includes('Equipo CI'), false, 'Filtro Ingresos no debe incluir compra de activo')
  assert.equal(incomeListText.includes('Ingreso CI'), true, 'Filtro Ingresos debe mostrar ingresos reales')

  await clickTestId(cdp, 'nav-desktop-mi-mundo')
  const macroKpis = await evalJs(
    cdp,
    `return {
      assets: document.querySelector('[data-testid="patrimonio-assets-total"]')?.textContent?.trim(),
      debts: document.querySelector('[data-testid="patrimonio-debts-total"]')?.textContent?.trim(),
      nw: document.querySelector('[data-testid="patrimonio-networth-total"]')?.textContent?.trim(),
    }`,
  )
  assert.equal(macroKpis.assets, '+US$ 300')
  assert.equal(macroKpis.debts, '-US$ 550')
  assert.equal(macroKpis.nw, '+US$ 1.500')

  // Historial Atrás/Adelante
  await evalJs(cdp, 'window.history.back()')
  await sleep(400)
  assert.equal(await evalJs(cdp, 'return window.location.pathname'), '/finanzas')
  await evalJs(cdp, 'window.history.forward()')
  await sleep(400)
  assert.equal(await evalJs(cdp, 'return window.location.pathname'), '/mi-mundo')

  console.log('CI_BROWSER_E2E: verifying responsive navigation')
  // Responsive 320, 390 y 1440 sin desborde horizontal + barra móvil oculta en Registrar
  for (const vp of [
    { w: 320, h: 740, mobile: true },
    { w: 390, h: 844, mobile: true },
    { w: 1440, h: 900, mobile: false },
  ]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.w,
      height: vp.h,
      deviceScaleFactor: 1,
      mobile: vp.mobile,
    })
    await sleep(200)
    for (const sec of ['inicio', 'finanzas', 'mi-mundo']) {
      await clickTestId(cdp, vp.w < 1024 ? `nav-mobile-${sec}` : `nav-desktop-${sec}`)
      const overflow = await evalJs(
        cdp,
        'return document.documentElement.scrollWidth - document.documentElement.clientWidth;',
      )
      assert.ok(overflow <= 1, `Desborde horizontal en ${vp.w}px (${sec}): ${overflow}px`)
    }
    if (vp.w === 390) {
      await clickTestId(cdp, 'mobile-register-btn')
      const hidden = await evalJs(cdp, 'return !document.querySelector(\'[data-testid="mobile-bottom-nav"]\');')
      assert.equal(hidden, true)
      await evalJs(cdp, `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));`)
      await sleep(250)
      const closedByEsc = await evalJs(cdp, 'return !document.querySelector(\'[data-testid="quick-register-sheet"]\');')
      assert.equal(closedByEsc, true, 'Escape debe cerrar QuickRegisterSheet')
    }
  }

  assert.equal(supabaseRequests.length, 0, 'Cero requests a supabase.co en CI')
  assert.equal(consoleErrors.length, 0, `Errores JS en CI: ${consoleErrors.join('; ')}`)
  console.log('CI_BROWSER_E2E_PASSED', JSON.stringify({ finKpis, macroKpis, supabaseRequests: 0, consoleErrors: 0 }))
  exitCode = 0
} catch (err) {
  console.error('CI_BROWSER_E2E_FAILED', err)
} finally {
  try {
    if (cdp) cdp.close()
  } catch (err) {
    console.error('CDP cleanup failed:', err)
    exitCode = 1
  }
  stopProcessTrees('SIGTERM')
  await sleep(750)
  stopProcessTrees('SIGKILL')
  try {
    rmSync(chromeProfile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  } catch (err) {
    console.error('Chrome profile cleanup:', err.message)
    exitCode = 1
  }
  console.log('CI_BROWSER_E2E_CLEANUP_COMPLETE')
  await Promise.all([
    new Promise((resolve) => process.stdout.write('', resolve)),
    new Promise((resolve) => process.stderr.write('', resolve)),
  ])
  clearTimeout(watchdog)
  process.exit(exitCode)
}
