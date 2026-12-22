import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

const CHAVE_SESSAO = 'liturgia_sessao'

/**
 * What an invite or password-recovery email put after the "#" of the address.
 * Read before createClient(), which consumes and clears it.
 */
export const ligacaoDoEmail: { tipo: string | null; erro: string | null } = (() => {
  if (typeof window === 'undefined') return { tipo: null, erro: null }
  const p = new URLSearchParams(window.location.hash.slice(1))
  return { tipo: p.get('type'), erro: p.get('error_code') ?? p.get('error') }
})()

/** Call once the email link was dealt with, so later pages don't handle it again. */
export function limparLigacaoDoEmail() {
  ligacaoDoEmail.tipo = null
  ligacaoDoEmail.erro = null
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storageKey: CHAVE_SESSAO,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

/** A session is saved here, even if it can't be renewed right now (no internet). */
export function temSessaoGuardada(): boolean {
  try { return !!localStorage.getItem(CHAVE_SESSAO) } catch { return false }
}
