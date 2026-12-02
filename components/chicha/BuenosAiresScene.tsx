'use client'

import type { ChichaState } from '@/components/chicha/types'

interface BuenosAiresSceneProps {
  state: ChichaState
  reducedMotion: boolean
}

const RAIN_DROPS = [
  { x: 18, y: 12, len: 14, delay: '0s', dur: '1.15s' },
  { x: 46, y: 40, len: 16, delay: '0.35s', dur: '1.05s' },
  { x: 74, y: 8, len: 12, delay: '0.7s', dur: '1.25s' },
  { x: 102, y: 28, len: 18, delay: '0.18s', dur: '1.1s' },
  { x: 134, y: 15, len: 14, delay: '0.55s', dur: '1.2s' },
  { x: 162, y: 36, len: 15, delay: '0.9s', dur: '1.08s' },
  { x: 196, y: 10, len: 16, delay: '0.28s', dur: '1.18s' },
  { x: 224, y: 32, len: 13, delay: '0.62s', dur: '1.12s' },
  { x: 258, y: 18, len: 17, delay: '0.12s', dur: '1.06s' },
  { x: 288, y: 44, len: 15, delay: '0.48s', dur: '1.22s' },
  { x: 306, y: 20, len: 14, delay: '0.82s', dur: '1.14s' },
]

/**
 * Escenario independiente: Buenos Aires nocturno con estética pixel art cyberpunk.
 * Sin textos, cifras financieras ni barras fijas incrustadas en el gráfico.
 */
export default function BuenosAiresScene({ state, reducedMotion }: BuenosAiresSceneProps) {
  const isPositive = state === 'celebrating' || state === 'levelUp' || state === 'happy'
  const isWorried = state === 'worried'

  const horizonGlow = isWorried
    ? 'rgba(255, 46, 85, 0.18)'
    : state === 'levelUp'
      ? 'rgba(192, 132, 252, 0.28)'
      : isPositive
        ? 'rgba(0, 255, 157, 0.22)'
        : 'rgba(139, 92, 246, 0.24)'

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <svg
        viewBox="0 0 320 210"
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ba-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#070812" />
            <stop offset="48%" stopColor="#120e28" />
            <stop offset="80%" stopColor="#1e1238" />
            <stop offset="100%" stopColor="#120d22" />
          </linearGradient>
          <radialGradient id="ba-neon-haze" cx="50%" cy="62%" r="58%">
            <stop offset="0%" stopColor={horizonGlow} />
            <stop offset="65%" stopColor="rgba(56, 189, 248, 0.08)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
          <linearGradient id="ba-street" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#131122" />
            <stop offset="35%" stopColor="#0b0b14" />
            <stop offset="100%" stopColor="#06070c" />
          </linearGradient>
        </defs>

        {/* Nocturnal Sky */}
        <rect x="0" y="0" width="320" height="156" fill="url(#ba-sky)" />
        <rect x="0" y="0" width="320" height="156" fill="url(#ba-neon-haze)" />

        {/* Subtle Pixel Clouds / Nocturnal Haze */}
        <g opacity="0.22">
          <rect x="24" y="24" width="46" height="4" fill="#4c1d95" />
          <rect x="34" y="20" width="28" height="4" fill="#6d28d9" />
          <rect x="190" y="18" width="60" height="4" fill="#312e81" />
          <rect x="204" y="14" width="34" height="4" fill="#4338ca" />
        </g>

        {/* Far Skyline Silhouettes (Buenos Aires) */}
        <g fill="#0d0e1c">
          <rect x="0" y="72" width="26" height="84" />
          <rect x="28" y="54" width="32" height="102" />
          <rect x="64" y="84" width="24" height="72" />
          <rect x="92" y="64" width="38" height="92" />
          <rect x="136" y="78" width="30" height="78" />
          <rect x="172" y="58" width="36" height="98" />
          <rect x="256" y="68" width="28" height="88" />
          <rect x="286" y="48" width="34" height="108" />
        </g>

        {/* Porteño Historic Cupola Silhouette (left-mid, Av. de Mayo / Corrientes feel) */}
        <g fill="#121426">
          <rect x="74" y="96" width="28" height="60" />
          <rect x="78" y="88" width="20" height="8" />
          <rect x="82" y="82" width="12" height="6" />
          <rect x="86" y="76" width="4" height="6" />
          <rect x="87" y="70" width="2" height="6" fill="#6366f1" />
        </g>

        {/* Iconic Buenos Aires Obelisco (right-mid skyline focal point) */}
        <g>
          {/* Main shaft */}
          <rect x="234" y="32" width="2" height="4" fill="#4338ca" />
          <rect x="233" y="36" width="4" height="6" fill="#1b1c34" />
          <rect x="232" y="42" width="6" height="22" fill="#17182d" />
          <rect x="231" y="64" width="8" height="36" fill="#151629" />
          <rect x="230" y="100" width="10" height="56" fill="#121324" />
          {/* Cyan & magenta neon edge highlights on Obelisco */}
          <rect x="230" y="100" width="1" height="56" fill="#38bdf8" opacity="0.55" />
          <rect x="231" y="64" width="1" height="36" fill="#38bdf8" opacity="0.5" />
          <rect x="232" y="42" width="1" height="22" fill="#38bdf8" opacity="0.45" />
          <rect x="239" y="100" width="1" height="56" fill="#e879f9" opacity="0.45" />
          <rect x="238" y="64" width="1" height="36" fill="#e879f9" opacity="0.4" />
          {/* Top observation windows & beacon */}
          <rect x="234" y="44" width="2" height="2" fill="#38bdf8" />
          <rect x="234" y="29" width="2" height="2" fill="#ff2e55" />
        </g>

        {/* Foreground Urban Buildings (Left & Right framing the street) */}
        <g fill="#090a14">
          <rect x="0" y="44" width="48" height="112" />
          <rect x="48" y="88" width="22" height="68" />
          <rect x="262" y="54" width="58" height="102" />
          <rect x="248" y="96" width="14" height="60" />
        </g>

        {/* Pixel Lit Windows & Abstract Cyberpunk Neon Strips */}
        <g>
          {/* Left building cyan & violet windows */}
          <rect x="8" y="54" width="4" height="6" fill="#38bdf8" opacity="0.7" />
          <rect x="18" y="54" width="4" height="6" fill="#818cf8" opacity="0.45" />
          <rect x="28" y="54" width="4" height="6" fill="#e879f9" opacity="0.55" />
          <rect x="8" y="68" width="4" height="6" fill="#818cf8" opacity="0.4" />
          <rect x="28" y="68" width="4" height="6" fill="#38bdf8" opacity="0.65" />
          <rect x="18" y="82" width="4" height="6" fill="#c084fc" opacity="0.55" />
          <rect x="8" y="96" width="4" height="6" fill="#38bdf8" opacity="0.5" />
          <rect x="28" y="96" width="4" height="6" fill="#f472b6" opacity="0.65" />
          {/* Left vertical neon sign strip (magenta) */}
          <rect x="44" y="60" width="3" height="36" fill="#d946ef" opacity="0.85" />
          <rect x="45" y="62" width="1" height="32" fill="#f5d0fe" opacity="0.9" />

          {/* Midground distant glowing windows */}
          <rect x="102" y="76" width="3" height="4" fill="#38bdf8" opacity="0.45" />
          <rect x="110" y="76" width="3" height="4" fill="#c084fc" opacity="0.4" />
          <rect x="118" y="86" width="3" height="4" fill="#38bdf8" opacity="0.5" />
          <rect x="146" y="90" width="3" height="4" fill="#f472b6" opacity="0.45" />
          <rect x="154" y="98" width="3" height="4" fill="#38bdf8" opacity="0.4" />
          <rect x="180" y="72" width="3" height="5" fill="#818cf8" opacity="0.5" />
          <rect x="190" y="82" width="3" height="5" fill="#e879f9" opacity="0.5" />

          {/* Right building vertical cyan neon bar & windows */}
          <rect x="266" y="66" width="3" height="40" fill="#06b6d4" opacity="0.85" />
          <rect x="267" y="68" width="1" height="36" fill="#cffafe" opacity="0.9" />
          <rect x="278" y="66" width="5" height="6" fill="#a855f7" opacity="0.55" />
          <rect x="290" y="66" width="5" height="6" fill="#38bdf8" opacity="0.7" />
          <rect x="302" y="66" width="5" height="6" fill="#e879f9" opacity="0.45" />
          <rect x="278" y="82" width="5" height="6" fill="#38bdf8" opacity="0.5" />
          <rect x="290" y="96" width="5" height="6" fill="#e879f9" opacity="0.7" />
          <rect x="302" y="96" width="5" height="6" fill="#818cf8" opacity="0.45" />
        </g>

        {/* Street Horizon Line & Curb */}
        <rect x="0" y="154" width="320" height="2" fill="#2e1f4d" />
        <rect x="0" y="156" width="320" height="54" fill="url(#ba-street)" />

        {/* Distant Streetlight Dots */}
        <rect x="58" y="148" width="3" height="2" fill="#38bdf8" opacity="0.8" />
        <rect x="122" y="150" width="3" height="2" fill="#e879f9" opacity="0.75" />
        <rect x="196" y="150" width="3" height="2" fill="#38bdf8" opacity="0.75" />
        <rect x="252" y="148" width="3" height="2" fill="#c084fc" opacity="0.8" />

        {/* Wet Asphalt Neon Reflections (blue, violet & magenta puddles) */}
        <g opacity="0.52">
          {/* Magenta left puddle reflection */}
          <rect x="34" y="162" width="22" height="2" fill="#d946ef" opacity="0.65" />
          <rect x="38" y="167" width="16" height="2" fill="#e879f9" opacity="0.5" />
          <rect x="40" y="173" width="12" height="2" fill="#a21caf" opacity="0.4" />
          <rect x="42" y="180" width="8" height="2" fill="#d946ef" opacity="0.3" />

          {/* Violet center-left sheen */}
          <rect x="108" y="164" width="26" height="2" fill="#8b5cf6" opacity="0.45" />
          <rect x="114" y="171" width="18" height="2" fill="#6366f1" opacity="0.35" />

          {/* Cyan right puddle reflection */}
          <rect x="256" y="162" width="24" height="2" fill="#06b6d4" opacity="0.65" />
          <rect x="260" y="168" width="18" height="2" fill="#38bdf8" opacity="0.5" />
          <rect x="264" y="175" width="12" height="2" fill="#0891b2" opacity="0.4" />
          <rect x="266" y="182" width="8" height="2" fill="#38bdf8" opacity="0.28" />

          {/* Center ground rim glow under Chicha */}
          <rect
            x="128"
            y="186"
            width="64"
            height="3"
            fill={isWorried ? '#ff2e55' : isPositive ? '#00ff9d' : '#38bdf8'}
            opacity="0.35"
          />
          <rect
            x="138"
            y="191"
            width="44"
            height="2"
            fill={isWorried ? '#ff2e55' : '#c084fc'}
            opacity="0.25"
          />
        </g>

        {/* Subtle Animated Cyberpunk Rain Streaks */}
        <g opacity={reducedMotion ? 0.14 : 0.34}>
          {RAIN_DROPS.map((drop, i) => (
            <line
              key={i}
              x1={drop.x}
              y1={drop.y}
              x2={drop.x - 3}
              y2={drop.y + drop.len}
              stroke={i % 3 === 0 ? '#e879f9' : '#7dd3fc'}
              strokeWidth="1"
              className={reducedMotion ? '' : 'ba-rain-streak'}
              style={
                reducedMotion
                  ? undefined
                  : {
                      animationDelay: drop.delay,
                      animationDuration: drop.dur,
                    }
              }
            />
          ))}
        </g>
      </svg>
    </div>
  )
}
