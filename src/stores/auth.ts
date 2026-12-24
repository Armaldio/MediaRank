import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { supabase } from '@/services/supabase'

type Account = { id: string; email?: string }

const CACHE = 'account'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<Account | null>(null)
  let ready: Promise<void> | null = null

  function setUser(next: Account | null) {
    user.value = next && { id: next.id, email: next.email }
    if (user.value) localStorage.setItem(CACHE, JSON.stringify(user.value))
    else localStorage.removeItem(CACHE)
  }

  async function restore() {
    const { data, error } = await supabase.auth.getSession()
    // Without network an expired session cannot be refreshed: stay signed in.
    if (data.session || !isAuthRetryableFetchError(error)) setUser(data.session?.user ?? null)
  }

  /**
   * A known account opens the app at once (also offline); the session is checked
   * in the background.
   */
  function initialize() {
    ready ??= (async () => {
      supabase.auth.onAuthStateChange((event, session: Session | null) => {
        if (session) setUser(session.user)
        else if (event === 'SIGNED_OUT') setUser(null)
      })
      const cached = localStorage.getItem(CACHE)
      if (!cached) return restore()
      user.value = JSON.parse(cached)
      void restore()
    })()
    return ready
  }

  async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    setUser(data.user)
  }

  /** Returns false when the address still has to be confirmed. */
  async function signUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // The confirmation link comes back to the app, wherever it is served from.
      options: { emailRedirectTo: new URL(import.meta.env.BASE_URL, location.origin).href },
    })
    if (error) throw error
    setUser(data.session?.user ?? null)
    return Boolean(data.session)
  }

  async function signOut() {
    await supabase.auth.signOut({ scope: 'local' })
    setUser(null)
  }

  return { user, initialize, signIn, signUp, signOut }
})
