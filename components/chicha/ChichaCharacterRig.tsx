'use client'

import { motion } from 'framer-motion'
import type { ChichaAccessoryId, ChichaState } from '@/components/chicha/types'

interface ChichaCharacterRigProps {
  state: ChichaState
  isBlinking: boolean
  reducedMotion: boolean
  accessories?: ChichaAccessoryId[]
}

/**
 * Personaje CHICHA en pixel art cyberpunk detallado por capas anatómicas y de vestimenta.
 * Capas separadas:
 * 1. Sombra y halo de suelo
 * 2. Piernas (pantalones cargo oscuros + zapatillas urbanas)
 * 3. Torso (buzo negro con capucha, cordones, bolsillo canguro y rim-light neón)
 * 4. Brazos (independientes por estado, con pose de celebración)
 * 5. Cabeza (peinado oscuro, rasgos humanos, barba y bigote)
 * 6. Ojos y expresiones (parpadeo automático + 6 estados emocionales)
 * 7. Accesorios (slot extensible para evolución futura)
 */
export default function ChichaCharacterRig({
  state,
  isBlinking,
  reducedMotion,
  accessories = [],
}: ChichaCharacterRigProps) {
  const isCelebrating = state === 'celebrating' || state === 'levelUp'
  const isWorried = state === 'worried'
  const isFocused = state === 'focused'
  const isHappy = state === 'happy'

  // Sutil respiración en píxeles enteros para mantener nitidez pixel art sin deformación
  const torsoIdleAnim = reducedMotion
    ? {}
    : isCelebrating
      ? { y: [0, -1.5, 0] }
      : { y: [0, -0.8, 0] }

  const headIdleAnim = reducedMotion
    ? {}
    : isCelebrating
      ? { y: [0, -2, 0], rotate: [0, -1.5, 1.5, 0] }
      : isWorried
        ? { y: [0.4, 0.8, 0.4], rotate: [-1.2, 0, -1.2] }
        : isFocused
          ? { y: [0, -0.5, 0], rotate: [0, 0.8, 0] }
          : { y: [0, -1, 0], rotate: [0, 1.1, 0, -0.8, 0] }

  const armSwayAnim = reducedMotion
    ? {}
    : isCelebrating
      ? { y: [0, -2.2, 0] }
      : { y: [0, -0.6, 0] }

  const rimLeft = state === 'levelUp' ? '#00ff9d' : isWorried ? '#ff2e55' : '#38bdf8'
  const rimRight = state === 'levelUp' ? '#00e5ff' : '#e879f9'

  return (
    <svg
      viewBox="0 0 64 96"
      shapeRendering="crispEdges"
      className="h-full w-full overflow-visible"
      style={{ imageRendering: 'pixelated' }}
      role="img"
      aria-label={`Personaje CHICHA en estado ${state}`}
    >
      {/* CAPA 1: SOMBRA Y AURA DE SUELO */}
      <g className="chicha-layer-shadow">
        <rect x="17" y="90" width="30" height="3" fill="#05060b" opacity="0.85" />
        <rect x="20" y="92" width="24" height="2" fill="#05060b" opacity="0.65" />
        <rect
          x="15"
          y="91"
          width="34"
          height="1"
          fill={state === 'levelUp' ? '#00ff9d' : isWorried ? '#ff2e55' : '#38bdf8'}
          opacity={isCelebrating ? 0.7 : 0.35}
        />
      </g>

      {/* CAPA 2: PIERNAS — PANTALONES CARGO OSCUROS Y ZAPATILLAS */}
      <g className="chicha-layer-legs">
        {/* Cintura / Cadera pantalón */}
        <rect x="22" y="59" width="20" height="4" fill="#171b26" />
        <rect x="22" y="59" width="20" height="1" fill="#0c0e15" />

        {/* Pierna izquierda (cargo oscuro + bolsillo lateral) */}
        <rect x="21" y="63" width="9" height="21" fill="#171b26" />
        <rect x="23" y="64" width="4" height="18" fill="#202636" />
        <rect x="29" y="63" width="1" height="21" fill="#0e1119" />
        {/* Bolsillo cargo izquierdo */}
        <rect x="19" y="67" width="3" height="8" fill="#1d2230" />
        <rect x="19" y="67" width="3" height="2" fill="#2a3144" />
        <rect x="19" y="74" width="3" height="1" fill="#0d1018" />
        {/* Rim neon izquierdo */}
        <rect x="21" y="63" width="1" height="4" fill={rimLeft} opacity="0.35" />
        <rect x="21" y="75" width="1" height="9" fill={rimLeft} opacity="0.3" />
        {/* Pliegue rodilla izquierda */}
        <rect x="22" y="73" width="7" height="1" fill="#11141e" />
        <rect x="22" y="82" width="7" height="2" fill="#11141e" />

        {/* Pierna derecha (cargo oscuro + bolsillo lateral) */}
        <rect x="34" y="63" width="9" height="21" fill="#171b26" />
        <rect x="36" y="64" width="4" height="18" fill="#202636" />
        <rect x="34" y="63" width="1" height="21" fill="#0e1119" />
        {/* Bolsillo cargo derecho */}
        <rect x="42" y="67" width="3" height="8" fill="#1d2230" />
        <rect x="42" y="67" width="3" height="2" fill="#2a3144" />
        <rect x="42" y="74" width="3" height="1" fill="#0d1018" />
        {/* Rim neon derecho */}
        <rect x="42" y="75" width="1" height="9" fill={rimRight} opacity="0.3" />
        {/* Pliegue rodilla derecha */}
        <rect x="35" y="73" width="7" height="1" fill="#11141e" />
        <rect x="35" y="82" width="7" height="2" fill="#11141e" />

        {/* Zapatilla izquierda */}
        <rect x="19" y="84" width="11" height="5" fill="#131722" />
        <rect x="21" y="84" width="6" height="2" fill="#262e42" />
        <rect x="18" y="87" width="12" height="2" fill="#1c2230" />
        <rect x="18" y="89" width="12" height="2" fill="#d8e1ee" />
        <rect x="26" y="88" width="3" height="1" fill={rimLeft} opacity="0.85" />
        <rect x="18" y="91" width="12" height="1" fill="#080a10" />

        {/* Zapatilla derecha */}
        <rect x="34" y="84" width="11" height="5" fill="#131722" />
        <rect x="37" y="84" width="6" height="2" fill="#262e42" />
        <rect x="34" y="87" width="12" height="2" fill="#1c2230" />
        <rect x="34" y="89" width="12" height="2" fill="#d8e1ee" />
        <rect x="35" y="88" width="3" height="1" fill={rimRight} opacity="0.85" />
        <rect x="34" y="91" width="12" height="1" fill="#080a10" />
      </g>

      {/* CAPA 3: TORSO — BUZO NEGRO CON CAPUCHA (RESPIRACIÓN) */}
      <motion.g
        className="chicha-layer-torso"
        animate={torsoIdleAnim}
        transition={{ duration: isCelebrating ? 0.9 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Capucha caída detrás del cuello */}
        <rect x="20" y="29" width="24" height="5" fill="#0f121b" />
        <rect x="21" y="30" width="22" height="3" fill="#191e2c" />
        <rect x="20" y="29" width="2" height="4" fill={rimLeft} opacity="0.45" />
        <rect x="42" y="29" width="2" height="4" fill={rimRight} opacity="0.45" />

        {/* Cuerpo principal del buzo negro */}
        <rect x="19" y="33" width="26" height="26" fill="#11141d" />
        {/* Volumen y pliegues de tela */}
        <rect x="22" y="34" width="20" height="22" fill="#171b26" />
        <rect x="24" y="35" width="16" height="12" fill="#1d2230" />
        <rect x="21" y="33" width="2" height="25" fill="#0b0d14" />
        <rect x="41" y="33" width="2" height="25" fill="#0b0d14" />

        {/* Rim-light neón sutil en hombros y bordes */}
        <rect x="19" y="33" width="1" height="24" fill={rimLeft} opacity="0.55" />
        <rect x="44" y="33" width="1" height="24" fill={rimRight} opacity="0.5" />

        {/* Cuello interior y cordones de capucha */}
        <rect x="27" y="32" width="10" height="3" fill="#090b10" />
        <rect x="28" y="34" width="1" height="9" fill="#94a3b8" />
        <rect x="28" y="43" width="1" height="2" fill="#e2e8f0" />
        <rect x="35" y="34" width="1" height="8" fill="#94a3b8" />
        <rect x="35" y="42" width="1" height="2" fill="#e2e8f0" />

        {/* Bolsillo canguro frontal */}
        <rect x="24" y="48" width="16" height="8" fill="#12151f" />
        <rect x="25" y="48" width="14" height="1" fill="#293044" />
        <rect x="23" y="50" width="1" height="6" fill="#080a0f" />
        <rect x="40" y="50" width="1" height="6" fill="#080a0f" />
        <rect x="24" y="55" width="16" height="1" fill="#0b0d14" />

        {/* Pretina inferior del buzo */}
        <rect x="19" y="57" width="26" height="2" fill="#0d1018" />
        <rect x="21" y="57" width="22" height="1" fill="#1f2536" />
      </motion.g>

      {/* CAPA 4: BRAZOS — MOVIMIENTO INDEPENDIENTE Y POSE DE CELEBRACIÓN */}
      <motion.g
        className="chicha-layer-arms"
        animate={armSwayAnim}
        transition={{ duration: isCelebrating ? 0.75 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {isCelebrating ? (
          <>
            {/* Brazo izquierdo levantado en festejo */}
            <rect x="13" y="33" width="6" height="6" fill="#141822" />
            <rect x="10" y="23" width="6" height="12" fill="#171b26" />
            <rect x="10" y="23" width="1" height="12" fill={rimLeft} opacity="0.65" />
            <rect x="10" y="22" width="6" height="2" fill="#0e1118" />
            {/* Puño izquierdo */}
            <rect x="10" y="18" width="5" height="4" fill="#dca482" />
            <rect x="10" y="18" width="5" height="1" fill="#ebb899" />
            <rect x="14" y="19" width="1" height="3" fill="#bc8260" />

            {/* Brazo derecho levantado en festejo */}
            <rect x="45" y="33" width="6" height="6" fill="#141822" />
            <rect x="48" y="23" width="6" height="12" fill="#171b26" />
            <rect x="53" y="23" width="1" height="12" fill={rimRight} opacity="0.65" />
            <rect x="48" y="22" width="6" height="2" fill="#0e1118" />
            {/* Puño derecho */}
            <rect x="49" y="18" width="5" height="4" fill="#dca482" />
            <rect x="49" y="18" width="5" height="1" fill="#ebb899" />
            <rect x="49" y="19" width="1" height="3" fill="#bc8260" />
          </>
        ) : (
          <>
            {/* Brazo izquierdo relajado / en foco */}
            <rect x="13" y={isWorried ? 35 : 34} width="6" height="22" fill="#141822" />
            <rect x="15" y={isWorried ? 36 : 35} width="3" height="19" fill="#1c2130" />
            <rect x="13" y={isWorried ? 35 : 34} width="1" height="21" fill={rimLeft} opacity="0.55" />
            <rect x="13" y={isWorried ? 55 : 54} width="6" height="2" fill="#0c0e15" />
            {/* Mano izquierda */}
            <rect x="14" y={isWorried ? 57 : 56} width="4" height="5" fill="#dca482" />
            <rect x="14" y={isWorried ? 57 : 56} width="2" height="3" fill="#eab798" />
            <rect x="17" y={isWorried ? 58 : 57} width="1" height="4" fill="#be8362" />

            {/* Brazo derecho relajado / en foco */}
            <rect x="45" y={isWorried ? 35 : 34} width="6" height="22" fill="#141822" />
            <rect x="46" y={isWorried ? 36 : 35} width="3" height="19" fill="#1c2130" />
            <rect x="50" y={isWorried ? 35 : 34} width="1" height="21" fill={rimRight} opacity="0.55" />
            <rect x="45" y={isWorried ? 55 : 54} width="6" height="2" fill="#0c0e15" />
            {/* Mano derecha */}
            <rect x="46" y={isWorried ? 57 : 56} width="4" height="5" fill="#dca482" />
            <rect x="47" y={isWorried ? 57 : 56} width="2" height="3" fill="#eab798" />
            <rect x="46" y={isWorried ? 58 : 57} width="1" height="4" fill="#be8362" />
          </>
        )}
      </motion.g>

      {/* CAPA 5 & 6: CABEZA, PEINADO OSCURO, BARBA, BIGOTE Y EXPRESIONES */}
      <motion.g
        className="chicha-layer-head"
        style={{ originX: '32px', originY: '28px' }}
        animate={headIdleAnim}
        transition={{
          duration: isCelebrating ? 1.1 : 4.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        {/* Cuello */}
        <rect x="28" y="28" width="8" height="4" fill="#c28766" />
        <rect x="29" y="29" width="6" height="2" fill="#a86f50" />

        {/* Orejas */}
        <rect x="23" y="18" width="2" height="5" fill="#c78c6a" />
        <rect x="39" y="18" width="2" height="5" fill="#c78c6a" />

        {/* Rostro base (proporciones humanas) */}
        <rect x="25" y="13" width="14" height="15" fill="#dca482" />
        {/* Luces de frente y pómulos */}
        <rect x="27" y="14" width="10" height="4" fill="#eab99a" />
        <rect x="26" y="19" width="3" height="2" fill="#eab99a" />
        <rect x="35" y="19" width="3" height="2" fill="#eab99a" />
        {/* Nariz y sombreado sutil */}
        <rect x="31" y="18" width="2" height="4" fill="#ca8e6c" />
        <rect x="32" y="20" width="1" height="2" fill="#b47858" />
        {/* Rim-light neón sutil en borde de rostro */}
        <rect x="25" y="15" width="1" height="7" fill={rimLeft} opacity="0.28" />
        <rect x="38" y="15" width="1" height="7" fill={rimRight} opacity="0.28" />

        {/* Peinado oscuro detallado con volumen y textura */}
        <rect x="24" y="9" width="16" height="5" fill="#10121c" />
        <rect x="26" y="7" width="13" height="3" fill="#151826" />
        <rect x="28" y="6" width="9" height="2" fill="#1c2133" />
        {/* Mechones frontales */}
        <rect x="25" y="13" width="3" height="2" fill="#10121c" />
        <rect x="30" y="12" width="4" height="2" fill="#151826" />
        <rect x="36" y="13" width="3" height="2" fill="#10121c" />
        {/* Laterales y patillas */}
        <rect x="24" y="13" width="2" height="6" fill="#121520" />
        <rect x="38" y="13" width="2" height="6" fill="#121520" />
        {/* Brillos neón sutiles en cabello oscuro */}
        <rect x="26" y="8" width="3" height="1" fill={rimLeft} opacity="0.45" />
        <rect x="36" y="9" width="3" height="1" fill={rimRight} opacity="0.45" />

        {/* Barba y bigote detallados */}
        {/* Patillas que unen con barba */}
        <rect x="24" y="19" width="2" height="5" fill="#171924" />
        <rect x="38" y="19" width="2" height="5" fill="#171924" />
        {/* Mandíbula y mentón con barba */}
        <rect x="25" y="23" width="14" height="5" fill="#151722" />
        <rect x="27" y="27" width="10" height="2" fill="#10121b" />
        {/* Textura de barba */}
        <rect x="26" y="24" width="2" height="2" fill="#232738" />
        <rect x="36" y="24" width="2" height="2" fill="#232738" />
        {/* Bigote */}
        <rect x="28" y="22" width="8" height="2" fill="#131520" />
        <rect x="29" y="22" width="6" height="1" fill="#212536" />

        {/* CAPA 6: OJOS, CEJAS Y EXPRESIONES FACIALES */}
        <g className="chicha-layer-expression">
          {/* Cejas según estado */}
          {isFocused ? (
            <>
              <rect x="27" y="15" width="3" height="1" fill="#0d0f17" />
              <rect x="29" y="16" width="2" height="1" fill="#0d0f17" />
              <rect x="34" y="15" width="3" height="1" fill="#0d0f17" />
              <rect x="33" y="16" width="2" height="1" fill="#0d0f17" />
            </>
          ) : isWorried ? (
            <>
              <rect x="27" y="16" width="2" height="1" fill="#0d0f17" />
              <rect x="29" y="15" width="2" height="1" fill="#0d0f17" />
              <rect x="35" y="16" width="2" height="1" fill="#0d0f17" />
              <rect x="33" y="15" width="2" height="1" fill="#0d0f17" />
              {/* Gota de tensión sutil */}
              <rect x="39" y="15" width="1" height="2" fill="#38bdf8" />
            </>
          ) : (
            <>
              <rect x="27" y="15" width="4" height="1" fill="#0e1018" />
              <rect x="33" y="15" width="4" height="1" fill="#0e1018" />
            </>
          )}

          {/* Ojos con parpadeo automático */}
          {isBlinking ? (
            <>
              <rect x="27" y="18" width="3" height="1" fill="#141622" />
              <rect x="34" y="18" width="3" height="1" fill="#141622" />
            </>
          ) : state === 'celebrating' ? (
            <>
              {/* Ojos sonrientes de festejo */}
              <rect x="27" y="18" width="1" height="1" fill="#12141e" />
              <rect x="28" y="17" width="2" height="1" fill="#12141e" />
              <rect x="30" y="18" width="1" height="1" fill="#12141e" />
              <rect x="33" y="18" width="1" height="1" fill="#12141e" />
              <rect x="34" y="17" width="2" height="1" fill="#12141e" />
              <rect x="36" y="18" width="1" height="1" fill="#12141e" />
            </>
          ) : state === 'levelUp' ? (
            <>
              {/* Ojos energizados neón en subida de nivel */}
              <rect x="27" y="17" width="3" height="2" fill="#00ff9d" />
              <rect x="28" y="17" width="1" height="1" fill="#ffffff" />
              <rect x="34" y="17" width="3" height="2" fill="#00ff9d" />
              <rect x="35" y="17" width="1" height="1" fill="#ffffff" />
            </>
          ) : (
            <>
              {/* Ojos detallados (idle / happy / focused / worried) */}
              <rect x="27" y="17" width="3" height="2" fill="#f1f5f9" />
              <rect x="28" y="17" width="2" height="2" fill="#141824" />
              <rect x="28" y="17" width="1" height="1" fill={isFocused ? '#38bdf8' : '#ffffff'} />

              <rect x="34" y="17" width="3" height="2" fill="#f1f5f9" />
              <rect x="34" y="17" width="2" height="2" fill="#141824" />
              <rect x="34" y="17" width="1" height="1" fill={isFocused ? '#38bdf8' : '#ffffff'} />
            </>
          )}

          {/* Boca / Expresión dentro de la barba */}
          {isCelebrating || isHappy ? (
            <>
              <rect x="29" y="24" width="6" height="1" fill="#f8fafc" />
              {isCelebrating && <rect x="30" y="25" width="4" height="1" fill="#e2e8f0" />}
            </>
          ) : isWorried ? (
            <>
              <rect x="30" y="25" width="4" height="1" fill="#8f5d47" />
              <rect x="29" y="26" width="1" height="1" fill="#8f5d47" />
              <rect x="34" y="26" width="1" height="1" fill="#8f5d47" />
            </>
          ) : (
            <rect x="30" y="24" width="4" height="1" fill="#b47c5d" />
          )}
        </g>

        {/* Destellos pixelados en celebración / subida de nivel */}
        {isCelebrating && !reducedMotion && (
          <g>
            <rect x="17" y="10" width="2" height="2" fill="#00ff9d" />
            <rect x="45" y="12" width="2" height="2" fill="#00e5ff" />
            <rect x="31" y="2" width="2" height="2" fill={state === 'levelUp' ? '#e879f9' : '#fde047'} />
          </g>
        )}
      </motion.g>

      {/* CAPA 7: SLOT DE ACCESORIOS (PREPARADO PARA EVOLUCIÓN FUTURA) */}
      {accessories.length > 0 && (
        <g className="chicha-layer-accessories">
          {accessories.includes('smartwatch') && !isCelebrating && (
            <rect x="14" y="54" width="4" height="2" fill="#00e5ff" />
          )}
          {accessories.includes('neon-pin') && (
            <rect x="38" y="38" width="2" height="2" fill="#00ff9d" />
          )}
        </g>
      )}
    </svg>
  )
}
