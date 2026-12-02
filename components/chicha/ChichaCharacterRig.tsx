'use client'

import Image from 'next/image'
import { motion } from 'framer-motion'
import {
  CHICHA_ALL_STATES,
  CHICHA_SPRITE_PATHS,
  type ChichaSpriteKey,
  type ChichaState,
} from '@/components/chicha/types'

interface ChichaCharacterRigProps {
  state: ChichaState
  isBlinking?: boolean
  reducedMotion?: boolean
}

const SPRITE_KEYS: ChichaSpriteKey[] = [...CHICHA_ALL_STATES, 'blink']

const SPARK_PARTICLES = [
  { id: 'sp1', left: '16%', top: '22%', size: 6, color: '#00ff9d', delay: 0 },
  { id: 'sp2', left: '82%', top: '18%', size: 5, color: '#00e5ff', delay: 0.25 },
  { id: 'sp3', left: '10%', top: '52%', size: 5, color: '#f472b6', delay: 0.45 },
  { id: 'sp4', left: '88%', top: '46%', size: 6, color: '#c084fc', delay: 0.15 },
  { id: 'sp5', left: '24%', top: '10%', size: 4, color: '#38bdf8', delay: 0.6 },
  { id: 'sp6', left: '74%', top: '12%', size: 5, color: '#00ff9d', delay: 0.35 },
]

/**
 * Rig animado de alta fidelidad de CHICHA basado en sprites pixel art originales por estado.
 * - Mantiene precargados y alineados al píxel los 6 estados + frame de parpadeo (0ms sin parpadeo de carga).
 * - Aplica respiración natural, postura dinámica por estado, sombra de contacto reactiva y partículas
 *   cyberpunk controladas por código, respetando prefers-reduced-motion.
 */
export default function ChichaCharacterRig({
  state,
  isBlinking = false,
  reducedMotion = false,
}: ChichaCharacterRigProps) {
  const isCelebrating = state === 'celebrating'
  const isLevelUp = state === 'levelUp'
  const isWorried = state === 'worried'
  const isHappy = state === 'happy'

  // El parpadeo usa el frame chicha-blink alineado 1:1 en poses base (idle / focused)
  const activeSpriteKey: ChichaSpriteKey =
    isBlinking && (state === 'idle' || state === 'focused') ? 'blink' : state

  const breathAnimation = reducedMotion
    ? undefined
    : isLevelUp
      ? {
          y: [0, -5, 0, -2.5, 0],
          scaleY: [1, 1.022, 1, 1.012, 1],
          scaleX: [1, 0.992, 1, 0.996, 1],
        }
      : isCelebrating
        ? {
            y: [0, -6, 0, -3, 0],
            scaleY: [1, 1.02, 1, 1.01, 1],
            rotate: [0, -0.8, 0.8, 0],
          }
        : isWorried
          ? {
              y: [0, 0.8, 0],
              scaleY: [1, 0.992, 1],
              x: [0, -0.8, 0.8, 0],
            }
          : isHappy
            ? {
                y: [0, -2.5, 0],
                scaleY: [1, 1.014, 1],
              }
            : {
                y: [0, -1.6, 0],
                scaleY: [1, 1.011, 1],
              }

  const breathDuration = isCelebrating ? 1.15 : isLevelUp ? 1.5 : isWorried ? 2.4 : 3.2

  const dropShadowFilter = isLevelUp
    ? 'drop-shadow(-3px 0 10px rgba(236,72,153,0.48)) drop-shadow(3px 0 12px rgba(0,255,157,0.52))'
    : isCelebrating
      ? 'drop-shadow(-2px 0 8px rgba(236,72,153,0.38)) drop-shadow(3px 0 10px rgba(0,255,157,0.45))'
      : isWorried
        ? 'drop-shadow(-3px 0 10px rgba(255,46,85,0.48)) drop-shadow(2px 0 6px rgba(56,189,248,0.22))'
        : 'drop-shadow(-2px 0 8px rgba(236,72,153,0.32)) drop-shadow(2px 0 8px rgba(0,229,255,0.32))'

  return (
    <div className="relative flex h-full w-full select-none items-end justify-center">
      {/* Capa de aura y partículas pixeladas (solo en estados de festejo o subida de nivel) */}
      {(isLevelUp || isCelebrating) && !reducedMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <motion.div
            className="absolute inset-x-3 bottom-4 top-8 rounded-full blur-2xl"
            style={{
              background: isLevelUp
                ? 'radial-gradient(circle, rgba(192,132,252,0.35) 0%, rgba(0,255,157,0.20) 55%, transparent 78%)'
                : 'radial-gradient(circle, rgba(0,255,157,0.26) 0%, rgba(0,229,255,0.14) 55%, transparent 78%)',
            }}
            animate={{ opacity: [0.45, 0.85, 0.45], scale: [0.95, 1.05, 0.95] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          {SPARK_PARTICLES.map((sp) => (
            <motion.span
              key={sp.id}
              className="absolute block"
              style={{
                left: sp.left,
                top: sp.top,
                width: sp.size,
                height: sp.size,
                backgroundColor: sp.color,
                boxShadow: `0 0 8px ${sp.color}`,
              }}
              animate={{
                y: [6, -16, -24],
                opacity: [0, 1, 0],
                scale: [0.7, 1.15, 0.5],
              }}
              transition={{
                duration: 1.4,
                repeat: Infinity,
                delay: sp.delay,
                ease: 'easeOut',
              }}
            />
          ))}
        </div>
      )}

      {/* Sombra de contacto y reflejo neón en el asfalto mojado bajo las zapatillas */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1/2 z-0 h-4 w-[76%] -translate-x-1/2 rounded-full blur-[3px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(2,4,10,0.88) 0%, rgba(2,4,10,0.52) 55%, transparent 100%)',
        }}
        animate={
          reducedMotion
            ? undefined
            : {
                scaleX: isCelebrating || isLevelUp ? [1, 0.88, 1] : [1, 0.97, 1],
                opacity: [0.85, 0.72, 0.85],
              }
        }
        transition={{ duration: breathDuration, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Stack de sprites pixel art alineados al píxel con respiración anclada a los pies */}
      <motion.div
        className="relative z-10 h-full w-full origin-bottom"
        style={{ filter: dropShadowFilter }}
        animate={breathAnimation}
        transition={{
          duration: breathDuration,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {SPRITE_KEYS.map((spriteKey) => {
          const isVisible = spriteKey === activeSpriteKey
          return (
            <Image
              key={spriteKey}
              src={CHICHA_SPRITE_PATHS[spriteKey]}
              alt={isVisible ? 'CHICHA' : ''}
              width={291}
              height={640}
              priority
              unoptimized
              draggable={false}
              aria-hidden={!isVisible}
              className={`pointer-events-none absolute inset-0 h-full w-full object-contain object-bottom transition-opacity duration-75 [image-rendering:pixelated] ${
                isVisible ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )
        })}
      </motion.div>
    </div>
  )
}
