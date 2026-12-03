import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('http') &&
      !supabaseUrl.includes('tu-proyecto.supabase.co'),
  )
}

/**
 * Protege los datos reales de producción cuando la app corre en despliegues
 * Preview de Vercel o cuando se abre explícitamente en modo sandbox (?sandbox=1).
 */
export function isIsolatedPreviewMode(): boolean {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview') return true
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    if (params.get('sandbox') === '1' || params.get('demo') === '1') return true
    const host = window.location.hostname
    if (host.endsWith('.vercel.app') && host !== 'debt-slayer-app.vercel.app') {
      return true
    }
  }
  return false
}

let browserClient: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!browserClient) {
    const strictAuth = process.env.NEXT_PUBLIC_REQUIRE_SUPABASE_AUTH === 'true'
    browserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: strictAuth
        ? {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          }
        : {
            persistSession: true,
            autoRefreshToken: true,
          },
    })
  }
  return browserClient
}

export const supabase = getSupabaseClient()
