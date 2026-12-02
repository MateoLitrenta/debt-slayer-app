'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion'
import { AlertTriangle, Hand, Sparkles, User, Zap } from 'lucide-react'
import type { LifePhaseMeta } from '@/lib/rpgLogic'

const CLICK_QUIPS = [
  '¡A LIQUIDAR DEUDAS!',
  'MODO BESTIA ACTIVADO',
  'CERO GASTOS HORMIGA',
  'HOY SE ENTRENA EN SPORTCLUB',
  'NET WORTH EN ASCENSO',
]

interface InteractiveChichaAvatarProps {
  username: string
  level: number
  characterHp: number
  phase: LifePhaseMeta
  avatarFx: {
    id: number
    kind: 'damage' | 'xp'
    label: string
    detail?: string
  } | null
}

export default function InteractiveChichaAvatar({
  username,
  level,
  characterHp,
  phase,
  avatarFx,
}: InteractiveChichaAvatarProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const reactionControls = useAnimationControls()

  const [imgError, setImgError] = useState(false)
  const [clickQuip, setClickQuip] = useState<{ id: number; text: string } | null>(null)
  const [quipIndex, setQuipIndex] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  // Smooth spring parallax tracking cursor inside the character arena
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const smoothX = useSpring(mouseX, { stiffness: 140, damping: 18 })
  const smoothY = useSpring(mouseY, { stiffness: 140, damping: 18 })

  const rotateY = useTransform(smoothX, [-1, 1], [-12, 12])
  const rotateX = useTransform(smoothY, [-1, 1], [10, -10])
  const parallaxX = useTransform(smoothX, [-1, 1], [-14, 14])
  const parallaxY = useTransform(smoothY, [-1, 1], [-10, 10])

  const isDamageFx = avatarFx?.kind === 'damage'
  const isXpFx = avatarFx?.kind === 'xp'
  const isLowHp = characterHp <= 45

  // React to Game Events: violent shake on damage, energetic jump/bounce on XP gain
  useEffect(() => {
    if (!avatarFx) return

    if (avatarFx.kind === 'damage') {
      reactionControls.start({
        x: [0, -20, 20, -16, 16, -10, 10, -5, 0],
        y: [0, 3, -3, 4, -2, 0],
        rotate: [0, -6.5, 6.5, -4.5, 4.5, -2, 0],
        scale: [1, 0.92, 1.05, 0.94, 1.02, 1],
        transition: { duration: 0.62, ease: 'easeInOut' },
      })
    } else if (avatarFx.kind === 'xp') {
      reactionControls.start({
        y: [0, -34, 4, -18, 2, 0],
        scale: [1, 1.11, 0.95, 1.05, 0.99, 1],
        rotate: [0, -3.5, 3.5, -1.5, 0],
        transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
      })
    }
  }, [avatarFx, reactionControls])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current || isDragging) return
    const rect = stageRef.current.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    mouseX.set(nx)
    mouseY.set(ny)
  }

  const handleMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  const handleAvatarClick = () => {
    if (isDragging) return
    const nextText = CLICK_QUIPS[quipIndex % CLICK_QUIPS.length]
    setQuipIndex((i) => i + 1)
    const id = Date.now()
    setClickQuip({ id, text: nextText })
    setTimeout(() => {
      setClickQuip((curr) => (curr?.id === id ? null : curr))
    }, 1700)

    reactionControls.start({
      scale: [1, 1.09, 0.95, 1.03, 1],
      y: [0, -14, 0],
      rotate: [0, -2.5, 2.5, 0],
      transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
    })
  }

  const activeAccent = isDamageFx || isLowHp ? '#ff2e55' : isXpFx ? '#00ff9d' : phase.accentHex

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-[340px] w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0c0e13]/90 px-4 py-6 sm:min-h-[385px]"
      style={{ perspective: 1000 }}
    >
      {/* Dynamic Radial Spotlight behind Chicha */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        animate={{
          opacity: isDamageFx ? [0.45, 0.9, 0.55] : isXpFx ? [0.45, 0.95, 0.6] : [0.35, 0.55, 0.35],
        }}
        transition={{ duration: isDamageFx || isXpFx ? 0.8 : 4, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          background: `radial-gradient(circle at 50% 48%, ${activeAccent}38 0%, ${activeAccent}12 38%, transparent 72%)`,
        }}
      />

      {/* Sci-Fi Floor Pedestal Ring */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-5 h-14 w-64 rounded-full blur-md sm:w-72"
        animate={{
          scaleX: [1, 1.08, 1],
          opacity: isDamageFx ? [0.55, 0.95, 0.55] : [0.4, 0.7, 0.4],
        }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          background: `radial-gradient(ellipse at center, ${activeAccent}55 0%, transparent 72%)`,
        }}
      />

      {/* Shockwave Ring on XP Gain */}
      <AnimatePresence>
        {isXpFx && avatarFx && (
          <motion.div
            key={`xp-ring-${avatarFx.id}`}
            initial={{ scale: 0.75, opacity: 0.95 }}
            animate={{ scale: 1.55, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="pointer-events-none absolute h-64 w-64 rounded-full border-2 border-[#00ff9d]"
          />
        )}
      </AnimatePresence>

      {/* Floating Game Event Banner (Damage or XP) */}
      <AnimatePresence>
        {avatarFx && (
          <motion.div
            key={`fx-banner-${avatarFx.id}`}
            initial={{ opacity: 0, y: 14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className={`pointer-events-none absolute top-3.5 z-30 flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono-num text-xs font-bold shadow-2xl backdrop-blur-md ${
              avatarFx.kind === 'damage'
                ? 'border-[#ff2e55]/80 bg-[#240c12]/90 text-[#ff6b85] shadow-[0_0_24px_rgba(255,46,85,0.45)]'
                : 'border-[#00ff9d]/80 bg-[#0b211a]/90 text-[#00ff9d] shadow-[0_0_24px_rgba(0,255,157,0.45)]'
            }`}
          >
            {avatarFx.kind === 'damage' ? (
              <AlertTriangle className="h-3.5 w-3.5 text-[#ff2e55]" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-[#00ff9d]" />
            )}
            <span>{avatarFx.label}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Playful Click Quip Bubble */}
      <AnimatePresence>
        {!avatarFx && clickQuip && (
          <motion.div
            key={clickQuip.id}
            initial={{ opacity: 0, y: 12, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className="pointer-events-none absolute top-4 z-30 flex items-center gap-1.5 rounded-full border border-[#00e5ff]/60 bg-[#0d1924]/95 px-3.5 py-1 font-mono-num text-[11px] font-bold text-[#00e5ff] shadow-[0_0_22px_rgba(0,229,255,0.3)]"
          >
            <Sparkles className="h-3 w-3" />
            <span>{clickQuip.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN INTERACTIVE FRAMER MOTION AVATAR CONTAINER */}
      <motion.div
        style={{ x: parallaxX, y: parallaxY, rotateX, rotateY }}
        className="relative z-20 flex items-center justify-center"
      >
        <motion.div
          drag
          dragConstraints={{ top: -38, bottom: 38, left: -52, right: 52 }}
          dragElastic={0.45}
          dragSnapToOrigin
          dragTransition={{ bounceStiffness: 320, bounceDamping: 18 }}
          onDragStart={() => setIsDragging(true)}
          onDragEnd={() => setTimeout(() => setIsDragging(false), 120)}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleAvatarClick}
          animate={reactionControls}
          className="relative cursor-grab select-none active:cursor-grabbing"
          title="Arrastrá o hacé clic en Chicha"
        >
          {/* Continuous Idle Breathing Layer */}
          <motion.div
            animate={{
              scale: [1, 1.032, 1],
              y: [0, -6, 0],
            }}
            transition={{
              duration: 3.6,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className={`relative h-[255px] w-[255px] overflow-hidden rounded-[2rem] border-2 bg-gradient-to-br transition-colors duration-300 sm:h-[295px] sm:w-[295px] ${
              isDamageFx || isLowHp
                ? 'border-[#ff2e55] from-[#ff2e55]/35 via-[#2e1018] to-[#0f0a0c]'
                : isXpFx
                  ? 'border-[#00ff9d] from-[#00ff9d]/30 via-[#0d2b22] to-[#091411]'
                  : phase.avatarBg
            }`}
            style={{
              borderColor: activeAccent,
              boxShadow: isDamageFx
                ? '0 0 52px rgba(255,46,85,0.68), inset 0 0 32px rgba(255,46,85,0.3)'
                : isXpFx
                  ? '0 0 56px rgba(0,255,157,0.72), inset 0 0 30px rgba(0,255,157,0.28)'
                  : `0 22px 60px rgba(0,0,0,0.72), 0 0 42px ${activeAccent}35, inset 0 0 28px ${activeAccent}1f`,
            }}
          >
            {/* Corner HUD Brackets */}
            <span className="pointer-events-none absolute left-3 top-3 z-20 h-4 w-4 border-l-2 border-t-2 border-white/40" />
            <span className="pointer-events-none absolute right-3 top-3 z-20 h-4 w-4 border-r-2 border-t-2 border-white/40" />
            <span className="pointer-events-none absolute bottom-3 left-3 z-20 h-4 w-4 border-b-2 border-l-2 border-white/40" />
            <span className="pointer-events-none absolute bottom-3 right-3 z-20 h-4 w-4 border-b-2 border-r-2 border-white/40" />

            {!imgError ? (
              <Image
                src="/avatar-chicha.jpg"
                alt={`Render 3D interactivo de ${username}`}
                fill
                sizes="(max-width: 640px) 255px, 295px"
                priority
                draggable={false}
                onError={() => setImgError(true)}
                className={`pointer-events-none object-cover transition-all duration-300 ${
                  isDamageFx || isLowHp
                    ? 'contrast-125 hue-rotate-[-16deg] saturate-150'
                    : isXpFx
                      ? 'brightness-115 contrast-105 saturate-125'
                      : ''
                }`}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
                <div
                  className="mb-3 flex h-28 w-28 items-center justify-center rounded-full border-2 bg-[#0c0f15]/80"
                  style={{
                    borderColor: `${activeAccent}88`,
                    boxShadow: `0 0 32px ${activeAccent}35`,
                  }}
                >
                  <User className="h-14 w-14 stroke-[1.6]" style={{ color: activeAccent }} />
                </div>
                <div className="font-display text-xl font-bold tracking-tight text-white">
                  {username}
                </div>
                <div className="font-mono-num mt-1 rounded-md border border-white/10 bg-black/40 px-2.5 py-1 text-[10px] text-slate-300">
                  /public/avatar-chicha.jpg
                </div>
              </div>
            )}

            {/* Damage Glitch Scanline Overlay */}
            {(isDamageFx || isLowHp) && (
              <div
                className="pointer-events-none absolute inset-0 z-10 bg-[#ff2e55]/20 mix-blend-screen"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(255,46,85,0.3) 0px, rgba(255,46,85,0.3) 2px, transparent 2px, transparent 5px)',
                }}
              />
            )}

            {/* XP Gain Radiant Inner Ring */}
            {isXpFx && (
              <div className="pointer-events-none absolute inset-0 z-10 rounded-[2rem] ring-4 ring-inset ring-[#00ff9d]/60" />
            )}

            {/* Bottom Nameplate Overlay inside Character Card */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-3 pt-8">
              <div className="flex items-center justify-between font-mono-num">
                <span className="text-xs font-bold tracking-wider text-white">
                  {username.toUpperCase()} · LVL {String(level).padStart(2, '0')}
                </span>
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: `${activeAccent}25`,
                    color: activeAccent,
                  }}
                >
                  HP {characterHp}%
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Subtle Interactive Gesture Hint */}
      <div className="relative z-10 mt-3.5 flex items-center gap-2 font-mono-num text-[10px] text-slate-500">
        <Hand className="h-3 w-3 text-slate-400" />
        <span>INTERACTIVO: MOVÉ EL CURSOR · ARRASTRÁ · HACÉ CLIC EN CHICHA</span>
      </div>
    </div>
  )
}
