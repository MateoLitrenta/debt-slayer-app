'use client'

import Image from 'next/image'
import { motion, type MotionValue } from 'framer-motion'
import { CHICHA_SCENE_PATHS, type ChichaSceneId, type ChichaState } from '@/components/chicha/types'

interface BuenosAiresSceneProps {
  state: ChichaState
  sceneId?: ChichaSceneId
  reducedMotion?: boolean
  parallaxX?: MotionValue<number>
  parallaxY?: MotionValue<number>
}

const RAIN_STREAKS = [
  { id: 'r1', left: '6%', top: '-12%', h: 24, delay: '0s', dur: '1.05s', color: '#7dd3fc' },
  { id: 'r2', left: '14%', top: '-8%', h: 18, delay: '0.35s', dur: '0.95s', color: '#f472b6' },
  { id: 'r3', left: '22%', top: '-16%', h: 26, delay: '0.7s', dur: '1.15s', color: '#38bdf8' },
  { id: 'r4', left: '31%', top: '-10%', h: 20, delay: '0.2s', dur: '1.0s', color: '#60a5fa' },
  { id: 'r5', left: '40%', top: '-14%', h: 22, delay: '0.85s', dur: '1.2s', color: '#7dd3fc' },
  { id: 'r6', left: '51%', top: '-6%', h: 19, delay: '0.5s', dur: '1.1s', color: '#38bdf8' },
  { id: 'r7', left: '61%', top: '-18%', h: 28, delay: '0.1s', dur: '0.98s', color: '#22d3ee' },
  { id: 'r8', left: '72%', top: '-9%', h: 21, delay: '0.62s', dur: '1.12s', color: '#38bdf8' },
  { id: 'r9', left: '83%', top: '-15%', h: 24, delay: '0.28s', dur: '1.04s', color: '#00e5ff' },
  { id: 'r10', left: '92%', top: '-11%', h: 20, delay: '0.78s', dur: '1.18s', color: '#7dd3fc' },
  { id: 'r11', left: '26%', top: '12%', h: 16, delay: '0.45s', dur: '1.08s', color: '#f472b6' },
  { id: 'r12', left: '77%', top: '10%', h: 18, delay: '0.92s', dur: '1.02s', color: '#00e5ff' },
]

/**
 * Escenario urbano nocturno de Buenos Aires (completamente independiente del personaje).
 * Combina fondo pixel art de alta resolución con capas dinámicas de iluminación neón,
 * reflejos sobre el asfalto mojado y lluvia animada que respeta prefers-reduced-motion.
 * No incluye números financieros, barras de experiencia ni niveles estáticos.
 */
export default function BuenosAiresScene({
  state,
  sceneId = 'buenos-aires-night',
  reducedMotion = false,
  parallaxX,
  parallaxY,
}: BuenosAiresSceneProps) {
  const isAlert = state === 'worried'
  const isUpbeat = state === 'happy' || state === 'celebrating' || state === 'levelUp'
  const isLevelUp = state === 'levelUp'

  const atmosphereTint = isAlert
    ? 'radial-gradient(circle at 50% 48%, rgba(255,46,85,0.20) 0%, rgba(15,10,24,0.34) 68%, rgba(7,8,15,0.68) 100%)'
    : isLevelUp
      ? 'radial-gradient(circle at 50% 45%, rgba(192,132,252,0.22) 0%, rgba(0,255,157,0.12) 44%, rgba(7,8,15,0.58) 100%)'
      : isUpbeat
        ? 'radial-gradient(circle at 50% 48%, rgba(0,255,157,0.16) 0%, rgba(0,229,255,0.10) 48%, rgba(7,8,15,0.56) 100%)'
        : 'radial-gradient(circle at 50% 48%, rgba(0,229,255,0.08) 0%, rgba(11,13,26,0.26) 62%, rgba(6,7,13,0.64) 100%)'

  const rainOpacity = isAlert ? 0.62 : isUpbeat ? 0.34 : 0.48

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl bg-[#070812]"
    >
      {/* Capa 1: Fondo pixel art nocturno de Buenos Aires con parallax sutil */}
      <motion.div
        style={reducedMotion ? undefined : { x: parallaxX, y: parallaxY }}
        className="absolute -inset-3"
      >
        <Image
          src={CHICHA_SCENE_PATHS[sceneId]}
          alt=""
          fill
          priority
          unoptimized
          sizes="(max-width: 768px) 100vw, 720px"
          className="object-cover object-center [image-rendering:pixelated]"
        />
      </motion.div>

      {/* Capa 2: Iluminación neón reactiva al estado (magenta izquierda + cian derecha) */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{ background: atmosphereTint }}
      />

      <motion.div
        className="absolute -left-10 top-1/4 h-48 w-44 rounded-full blur-3xl"
        style={{
          background: isAlert
            ? 'rgba(255, 46, 85, 0.28)'
            : 'rgba(236, 72, 153, 0.22)',
        }}
        animate={
          reducedMotion
            ? undefined
            : { opacity: [0.55, 0.85, 0.6, 0.9, 0.55] }
        }
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div
        className="absolute -right-8 top-1/4 h-48 w-44 rounded-full blur-3xl"
        style={{
          background: isUpbeat
            ? 'rgba(0, 255, 157, 0.24)'
            : 'rgba(0, 229, 255, 0.22)',
        }}
        animate={
          reducedMotion
            ? undefined
            : { opacity: [0.5, 0.82, 0.58, 0.78, 0.5] }
        }
        transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
      />

      {/* Capa 3: Reflejos dinámicos sutiles en los charcos del asfalto */}
      <motion.div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            'linear-gradient(180deg, transparent 0%, rgba(12,10,22,0.18) 38%, rgba(8,9,18,0.68) 100%)',
        }}
      />

      {!reducedMotion && (
        <motion.div
          className="absolute bottom-6 left-1/2 h-8 w-56 -translate-x-1/2 rounded-full blur-xl"
          style={{
            background: isLevelUp
              ? 'linear-gradient(90deg, rgba(236,72,153,0.45), rgba(0,255,157,0.45), rgba(0,229,255,0.45))'
              : isAlert
                ? 'linear-gradient(90deg, rgba(255,46,85,0.45), rgba(236,72,153,0.35), rgba(255,94,58,0.3))'
                : 'linear-gradient(90deg, rgba(236,72,153,0.35), rgba(56,189,248,0.22), rgba(0,229,255,0.38))',
          }}
          animate={{ opacity: [0.42, 0.75, 0.48, 0.68, 0.42], scaleX: [0.96, 1.04, 0.98, 1.02, 0.96] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Capa 4: Lluvia urbana animada (respeta prefers-reduced-motion) */}
      {!reducedMotion && (
        <div className="absolute inset-0 overflow-hidden" style={{ opacity: rainOpacity }}>
          {RAIN_STREAKS.map((drop) => (
            <span
              key={drop.id}
              className="ba-rain-streak absolute block w-[1.5px] rounded-full"
              style={{
                left: drop.left,
                top: drop.top,
                height: `${drop.h}px`,
                background: `linear-gradient(180deg, transparent, ${drop.color})`,
                animationDelay: drop.delay,
                animationDuration: drop.dur,
              }}
            />
          ))}
        </div>
      )}

      {/* Viñeta suave para enfocar visualmente a CHICHA como protagonista */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 72% 78% at 50% 56%, transparent 45%, rgba(6,7,12,0.58) 100%)',
        }}
      />
    </div>
  )
}
