import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import supabase from '../services/supabase'
import { useAuthStore } from './auth'
import { useToast } from 'vue-toastification'

export const useUserPreferencesStore = defineStore('userPreferences', () => {
  const theme = ref<'dark' | 'light'>('dark')
  const lastSyncDate = ref<string | null>(null)
  const isLoading = ref(false)
  const preferenceId = ref<string | null>(null)

  const toast = useToast()
  const authStore = useAuthStore()

  async function loadPreferences() {
    if (!authStore.isAuthenticated) return

    isLoading.value = true
    try {
      const { data, error } = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', authStore.user?.id)
        .single()

      if (error && error.code !== 'PGRST116') throw error

      console.log('data', data)

      if (data) {
        preferenceId.value = data.id
        theme.value = data.theme || 'dark'
        lastSyncDate.value = data.last_sync_date

        // Apply theme immediately after loading
        applyTheme(theme.value)
      } else {
        // Create default preferences if none exist
        await createInitialPreferences()
      }
    } catch (error) {
      console.error('Error loading user preferences:', error)
      toast.error('Failed to load your preferences.')
    } finally {
      isLoading.value = false
    }
  }

  async function createInitialPreferences() {
    if (!authStore.isAuthenticated) return false

    try {
      const preferences = {
        user_id: authStore.user?.id,
        theme: 'dark',
        last_sync_date: null
      }

      const { data, error } = await supabase
        .from('user_preferences')
        .insert(preferences)
        .select()
        .single()

      if (error) throw error

      if (data) {
        preferenceId.value = data.id
      }

      return true
    } catch (error) {
      console.error('Error creating initial preferences:', error)
      return false
    }
  }

  async function savePreferences() {
    if (!authStore.isAuthenticated) return false

    isLoading.value = true
    try {
      const preferences = {
        theme: theme.value,
        last_sync_date: lastSyncDate.value
      }

      let error

      if (preferenceId.value) {
        // Update existing preferences
        ({ error } = await supabase
          .from('user_preferences')
          .update(preferences)
          .eq('id', preferenceId.value))
      } else {
        // Create new preferences
        ({ error } = await supabase
          .from('user_preferences')
          .insert({
            ...preferences,
            user_id: authStore.user?.id
          }))
      }

      if (error) throw error

      toast.success('Preferences saved successfully!')
      return true
    } catch (error) {
      console.error('Error saving user preferences:', error)
      toast.error('Failed to save your preferences.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function updateLastSyncDate() {
    if (!authStore.isAuthenticated) return false

    const now = new Date().toISOString()
    lastSyncDate.value = now

    return await savePreferences()
  }

  function applyTheme(newTheme: 'dark' | 'light') {
    document.documentElement.setAttribute('data-theme', newTheme)
  }

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    applyTheme(theme.value)
    savePreferences()
  }

  // Watch for auth state changes
  watch(() => authStore.isAuthenticated, (isAuthenticated) => {
    if (isAuthenticated) {
      loadPreferences()
    } else {
      // Reset to defaults when logged out
      theme.value = 'dark'
      lastSyncDate.value = null
      preferenceId.value = null
      applyTheme('dark')
    }
  }, { immediate: true })

  return {
    theme,
    lastSyncDate,
    isLoading,
    loadPreferences,
    savePreferences,
    updateLastSyncDate,
    toggleTheme
  }
})