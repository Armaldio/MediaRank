import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import supabase from '../services/supabase'
import { useToast } from 'vue-toastification'
import type { User } from '@supabase/supabase-js'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const isLoading = ref(true)
  const isInitialized = ref(false)
  const toast = useToast()

  const isAuthenticated = computed(() => !!user.value)

  async function initialize() {
    isLoading.value = true
    try {
      // Check for existing session
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session) {
        user.value = session.user
      }
    } catch (error) {
      console.error('Error initializing auth:', error)
    } finally {
      isLoading.value = false
      isInitialized.value = true
    }

    // Set up auth state change listener
    supabase.auth.onAuthStateChange((_event, session) => {
      user.value = session?.user || null
    })
  }

  async function register(email: string, password: string) {
    isLoading.value = true
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      })
      
      if (error) throw error
      
      user.value = data.user
      toast.success('Registration successful!')
      return true
    } catch (error: any) {
      console.error('Registration error:', error)
      toast.error(error.message || 'Registration failed. Please try again.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function login(email: string, password: string) {
    isLoading.value = true
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })
      
      if (error) throw error
      
      user.value = data.user
      toast.success('Login successful!')
      return true
    } catch (error: any) {
      console.error('Login error:', error)
      toast.error(error.message || 'Login failed. Please check your credentials.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function logout() {
    isLoading.value = true
    try {
      const { error } = await supabase.auth.signOut()
      
      if (error) throw error
      
      user.value = null
      toast.success('Logout successful.')
      return true
    } catch (error: any) {
      console.error('Logout error:', error)
      toast.error(error.message || 'Logout failed. Please try again.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function updateProfile(profile: Partial<User>) {
    isLoading.value = true
    try {
      const { data, error } = await supabase.auth.updateUser(profile)
      
      if (error) throw error
      
      user.value = data.user
      toast.success('Profile updated successfully!')
      return true
    } catch (error: any) {
      console.error('Update profile error:', error)
      toast.error(error.message || 'Failed to update profile. Please try again.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  async function resetPassword(email: string) {
    isLoading.value = true
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      
      if (error) throw error
      
      toast.success('Password reset email sent!')
      return true
    } catch (error: any) {
      console.error('Reset password error:', error)
      toast.error(error.message || 'Failed to send reset email. Please try again.')
      return false
    } finally {
      isLoading.value = false
    }
  }

  return {
    user,
    isAuthenticated,
    isLoading,
    isInitialized,
    initialize,
    register,
    login,
    logout,
    updateProfile,
    resetPassword
  }
})