export type ChichaState =
  | 'idle'
  | 'happy'
  | 'focused'
  | 'worried'
  | 'celebrating'
  | 'levelUp'

export type ChichaSpriteKey = ChichaState | 'blink'

export type ChichaOutfitId = 'street-hoodie'
export type ChichaAccessoryId = 'smartwatch' | 'headphones' | 'neon-pin'
export type ChichaSceneId = 'buenos-aires-night'

export interface ChichaAppearanceConfig {
  outfit: ChichaOutfitId
  accessories: ChichaAccessoryId[]
  scene: ChichaSceneId
}

export interface ChichaStateDescriptor {
  id: ChichaState
  label: string
  shortLabel: string
  caption: string
  accentHex: string
  badgeClass: string
}

/**
 * Recursos gráficos originales de alta fidelidad separados por estado/capa.
 * El escenario y el personaje son completamente independientes para futuras evoluciones.
 */
export const CHICHA_SPRITE_PATHS: Record<ChichaSpriteKey, string> = {
  idle: '/sprites/chicha/chicha-idle.webp',
  blink: '/sprites/chicha/chicha-blink.webp',
  happy: '/sprites/chicha/chicha-happy.webp',
  focused: '/sprites/chicha/chicha-focused.webp',
  worried: '/sprites/chicha/chicha-worried.webp',
  celebrating: '/sprites/chicha/chicha-celebrating.webp',
  levelUp: '/sprites/chicha/chicha-levelup.webp',
}

export const CHICHA_SCENE_PATHS: Record<ChichaSceneId, string> = {
  'buenos-aires-night': '/sprites/chicha/bg-buenos-aires.webp',
}

export const CHICHA_STATE_META: Record<ChichaState, ChichaStateDescriptor> = {
  idle: {
    id: 'idle',
    label: 'Estable',
    shortLabel: 'Normal',
    caption: 'Recorriendo la noche porteña con foco en tus objetivos financieros.',
    accentHex: '#00e5ff',
    badgeClass: 'border-[#00e5ff]/40 bg-[#00e5ff]/12 text-[#00e5ff]',
  },
  happy: {
    id: 'happy',
    label: 'Alegre',
    shortLabel: 'Alegre',
    caption: 'Buen ritmo: tus ingresos y decisiones están empujando tu patrimonio hacia arriba.',
    accentHex: '#00ff9d',
    badgeClass: 'border-[#00ff9d]/40 bg-[#00ff9d]/12 text-[#00ff9d]',
  },
  focused: {
    id: 'focused',
    label: 'Concentrado',
    shortLabel: 'En foco',
    caption: 'Disciplina activa: administrando tu flujo de dinero y reduciendo compromisos.',
    accentHex: '#38bdf8',
    badgeClass: 'border-sky-400/40 bg-sky-400/12 text-sky-300',
  },
  worried: {
    id: 'worried',
    label: 'Preocupado',
    shortLabel: 'Alerta',
    caption: 'Atención a los gastos recientes: cuidar la salud financiera es la prioridad.',
    accentHex: '#ff2e55',
    badgeClass: 'border-[#ff2e55]/45 bg-[#ff2e55]/15 text-[#ff5c7c]',
  },
  celebrating: {
    id: 'celebrating',
    label: 'Celebrando',
    shortLabel: 'Festejo',
    caption: '¡Gran avance! Un paso concreto más cerca de tus metas financieras.',
    accentHex: '#00ff9d',
    badgeClass: 'border-[#00ff9d]/50 bg-[#00ff9d]/15 text-[#00ff9d]',
  },
  levelUp: {
    id: 'levelUp',
    label: 'Subida de nivel',
    shortLabel: 'Nuevo nivel',
    caption: '¡Subiste de nivel! Tu constancia financiera y de hábitos está dando frutos.',
    accentHex: '#c084fc',
    badgeClass: 'border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-300',
  },
}

export const CHICHA_ALL_STATES: ChichaState[] = [
  'idle',
  'happy',
  'focused',
  'worried',
  'celebrating',
  'levelUp',
]
