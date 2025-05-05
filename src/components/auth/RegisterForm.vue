<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const isLoading = ref(false)

async function handleSubmit() {
  error.value = ''
  
  // Validate form
  if (!email.value || !password.value || !confirmPassword.value) {
    error.value = 'All fields are required'
    return
  }
  
  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match'
    return
  }
  
  if (password.value.length < 6) {
    error.value = 'Password must be at least 6 characters'
    return
  }
  
  // Attempt registration
  isLoading.value = true
  const success = await authStore.register(email.value, password.value)
  isLoading.value = false
  
  if (success) {
    router.push('/settings')
  }
}
</script>

<template>
  <form @submit.prevent="handleSubmit" class="auth-form">
    <h1 class="form-title">Create an Account</h1>
    
    <div v-if="error" class="form-error">
      {{ error }}
    </div>
    
    <div class="form-group">
      <label for="email">Email</label>
      <input 
        id="email" 
        type="email" 
        v-model="email" 
        placeholder="your@email.com"
        autocomplete="email"
        required
      />
    </div>
    
    <div class="form-group">
      <label for="password">Password</label>
      <input 
        id="password" 
        type="password" 
        v-model="password" 
        placeholder="Minimum 6 characters"
        autocomplete="new-password"
        required
      />
    </div>
    
    <div class="form-group">
      <label for="confirm-password">Confirm Password</label>
      <input 
        id="confirm-password" 
        type="password" 
        v-model="confirmPassword" 
        placeholder="Re-enter your password"
        autocomplete="new-password"
        required
      />
    </div>
    
    <button type="submit" class="btn btn-primary" :disabled="isLoading">
      <span v-if="isLoading">Creating Account...</span>
      <span v-else>Create Account</span>
    </button>
    
    <div class="form-footer">
      <p>Already have an account? <router-link to="/login">Log in</router-link></p>
    </div>
  </form>
</template>

<style lang="scss" scoped>
.auth-form {
  max-width: 400px;
  margin: 0 auto;
  padding: var(--spacing-4);
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  box-shadow: var(--shadow-sm);
}

.form-title {
  font-size: 1.5rem;
  margin-bottom: var(--spacing-3);
  text-align: center;
  color: var(--color-primary);
}

.form-error {
  background-color: rgba(244, 67, 54, 0.1);
  border-left: 3px solid var(--color-error);
  color: var(--color-error);
  padding: var(--spacing-2);
  margin-bottom: var(--spacing-3);
  border-radius: var(--border-radius-sm);
}

.form-group {
  margin-bottom: var(--spacing-3);
  
  label {
    display: block;
    margin-bottom: var(--spacing-1);
    font-weight: 500;
  }
  
  input {
    width: 100%;
  }
}

.form-footer {
  margin-top: var(--spacing-3);
  text-align: center;
  font-size: 0.875rem;
  
  a {
    font-weight: 600;
  }
}

button[type="submit"] {
  width: 100%;
  margin-top: var(--spacing-1);
}
</style>