'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion'
import { Sparkles } from 'lucide-react'
import BuenosAiresScene from '@/components/chicha/BuenosAiresScene'
import ChichaCharacterRig from '@/components/chicha/ChichaCharacterRig'
import {
  CHICHA_ALL_STATES,
  CHICHA_STATE_META,
  type ChichaState,
} from '@/components/chicha/types'

const TAP_MESSAGES = [
  'Paso firme. Cada peso ordenado cuenta.',
  'Buenos Aires de noche, foco en las metas.',
  'Disciplina financiera en marcha.',
  'Ordenando el patrimonio neto paso a paso.',
]

interface ChichaStageProps {
  activeState: ChichaState
  eventFeedback: {
    id: number
    kind: 'positive' | 'warning' | 'levelUp'
    label: string
  } | null
  showStatePreviewControls?: boolean
  onPreviewStateChange?: (state: ChichaState | null) => void
  previewOverride?: ChichaState | null
}

/**
 * Escenario interactivo completo de CHICHA:
 * Combina escenario porteño independiente + rig pixel art de alta fidelidad por sprites + física Framer Motion.
 * Respeta prefers-reduced-motion y funciona en escritorio, tablet y móvil.
 */
export default function ChichaStage({
  activeState,
  eventFeedback,
  showStatePreviewControls = false,
  onPreviewStateChange,
  previewOverride = null,
}: ChichaStageProps) {
  const reducedMotion = Boolean(useReducedMotion())
  const containerRef = useRef<HTMLDivElement>(null)
  const bodyControls = useAnimationControls()

  const [isBlinking, setIsBlinking] = useState(false)
  const [tapState, setTapState] = useState<ChichaState | null>(null)
  const [tapBubble, setTapBubble] = useState<{ id: number; text: string } | null>(null)
  const [tapIdx, setTapIdx] = useState(0)

  const displayedState: ChichaState = previewOverride ?? tapState ?? activeState
  const meta = CHICHA_STATE_META[displayedState]

  // Parallax 2.5D sutil solo en escritorio y si no hay prefers-reduced-motion
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 20 })
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 20 })
  const charShiftX = useTransform(smoothX, [-1, 1], [-8, 8])
  const charShiftY = useTransform(smoothY, [-1, 1], [-3, 3])
  const sceneShiftX = useTransform(smoothX, [-1, 1], [6, -6])
  const sceneShiftY = useTransform(smoothY, [-1, 1], [3, -3])

  // Parpadeo natural automático
  useEffect(() => {
    if (reducedMotion) return
    let timeoutId: ReturnType<typeof setTimeout>
    let blinkCloseId: ReturnType<typeof setTimeout>

    const scheduleBlink = () => {
      const waitMs = 3000 + Math.random() * 2300
      timeoutId = setTimeout(() => {
        setIsBlinking(true)
        blinkCloseId = setTimeout(() => {
          setIsBlinking(false)
          scheduleBlink()
        }, 150)
      }, waitMs)
    }

    scheduleBlink()
    return () => {
      clearTimeout(timeoutId)
      clearTimeout(blinkCloseId)
    }
  }, [reducedMotion])

  // Reacciones animadas al cambiar el estado financiero o recibir un evento
  useEffect(() => {
    if (reducedMotion || !eventFeedback) return

    if (eventFeedback.kind === 'warning') {
      bodyControls.start({
        x: [0, -8, 8, -5, 5, -2, 0],
        transition: { duration: 0.48, ease: 'easeInOut' },
      })
    } else if (eventFeedback.kind === 'levelUp') {
      bodyControls.start({
        y: [0, -16, 0, -9, 0],
        transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
      })
    } else {
      bodyControls.start({
        y: [0, -11, 0],
        transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] },
      })
    }
  }, [eventFeedback, bodyControls, reducedMotion])

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== 'mouse' || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    mouseX.set(nx)
    mouseY.set(ny)
  }

  const handlePointerLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  const handleInteract = () => {
    const nextMsg = TAP_MESSAGES[tapIdx % TAP_MESSAGES.length]
    setTapIdx((n) => n + 1)
    const id = Date.now()
    setTapBubble({ id, text: nextMsg })
    setTapState(displayedState === 'celebrating' ? 'happy' : 'celebrating')

    if (!reducedMotion) {
      bodyControls.start({
        y: [0, -10, 0],
        transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
      })
    }

    setTimeout(() => {
      setTapState(null)
    }, 1500)
    setTimeout(() => {
      setTapBubble((curr) => (curr?.id === id ? null : curr))
    }, 2300)
  }

  return (
    <div className="space-y-3">
      {/* Escenario Buenos Aires Nocturno + CHICHA protagonista interactivo */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative flex min-h-[360px] w-full flex-col items-center justify-end overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080912] px-3 pb-3.5 pt-10 sm:min-h-[430px] sm:px-4"
      >
        {/* Escenario porteño independiente */}
        <BuenosAiresScene
          state={displayedState}
          reducedMotion={reducedMotion}
          parallaxX={sceneShiftX}
          parallaxY={sceneShiftY}
        />

        {/* Feedback flotante dinámico (React overlay, fuera de los recursos gráficos) */}
        <AnimatePresence>
          {eventFeedback && (
            <motion.div
              key={`evt-${eventFeedback.id}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className={`pointer-events-none absolute top-3.5 z-20 rounded-full border px-3.5 py-1 font-mono-num text-[11px] font-bold shadow-xl backdrop-blur-md ${
                eventFeedback.kind === 'warning'
                  ? 'border-[#ff2e55]/70 bg-[#220b12]/90 text-[#ff6b85]'
                  : eventFeedback.kind === 'levelUp'
                    ? 'border-fuchsia-400/75 bg-[#1e0e29]/90 text-fuchsia-300'
                    : 'border-[#00ff9d]/70 bg-[#0b2019]/90 text-[#00ff9d]'
              }`}
            >
              {eventFeedback.label}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Burbuja sutil al tocar o hacer clic */}
        <AnimatePresence>
          {!eventFeedback && tapBubble && (
            <motion.div
              key={`tap-${tapBubble.id}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none absolute top-3.5 z-20 flex max-w-[92%] items-center gap-1.5 rounded-full border border-[#00e5ff]/55 bg-[#0c1622]/92 px-3.5 py-1 text-[11px] font-medium text-sky-200 shadow-lg backdrop-blur-md"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[#00e5ff]" />
              <span className="truncate">{tapBubble.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Personaje CHICHA interactivo (protagonista visual) */}
        <motion.div
          style={reducedMotion ? undefined : { x: charShiftX, y: charShiftY }}
          className="relative z-10"
        >
          <motion.button
            type="button"
            onClick={handleInteract}
            animate={bodyControls}
            whileHover={reducedMotion ? undefined : { y: -3 }}
            whileTap={reducedMotion ? undefined : { scale: 0.975 }}
            aria-label={`Interactuar con CHICHA (estado actual: ${meta.label})`}
            className="group relative block h-[292px] w-[134px] cursor-pointer bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff] sm:h-[348px] sm:w-[160px]"
          >
            <ChichaCharacterRig
              state={displayedState}
              isBlinking={isBlinking}
              reducedMotion={reducedMotion}
            />
          </motion.button>
        </motion.div>

        {/* Indicador discreto de interacción */}
        <div className="relative z-10 mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-2xl border border-white/[0.1] bg-black/68 px-3 py-1 text-center font-mono-num text-[10px] text-slate-200 backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: meta.accentHex }}
            />
            <span>Estado: {meta.label}</span>
          </span>
          <span className="hidden text-slate-500 sm:inline">·</span>
          <span className="text-slate-300">Tocá a CHICHA para interactuar</span>
        </div>
      </div>

      {/* Descripción dinámica del estado (fuera del recurso gráfico) */}
      <p className="text-xs leading-relaxed text-slate-300">{meta.caption}</p>

      {/* Selector de estados para pruebas en entorno aislado / desarrollo */}
      {showStatePreviewControls && onPreviewStateChange && (
        <div className="neu-inset rounded-xl p-2.5">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Probar estados de CHICHA (entorno sintético)
            </span>
            {previewOverride && (
              <button
                type="button"
                onClick={() => onPreviewStateChange(null)}
                className="font-mono-num cursor-pointer text-[10px] font-semibold text-[#00e5ff] hover:underline"
              >
                Volver a automático
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CHICHA_ALL_STATES.map((st) => {
              const stMeta = CHICHA_STATE_META[st]
              const selected = displayedState === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => onPreviewStateChange(st)}
                  className={`font-mono-num cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                    selected
                      ? stMeta.badgeClass
                      : 'border-white/[0.07] bg-[#0e1118] text-slate-400 hover:border-white/20 hover:text-slate-200'
                  }`}
                >
                  {stMeta.shortLabel}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
