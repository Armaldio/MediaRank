<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const email = ref('')
const password = ref('')
const error = ref('')
const isLoading = ref(false)

async function handleSubmit() {
  error.value = ''
  
  // Validate form
  if (!email.value || !password.value) {
    error.value = 'Email and password are required'
    return
  }
  
  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email.value)) {
    error.value = 'Please enter a valid email address'
    return
  }
  
  // Attempt login
  isLoading.value = true
  const success = await authStore.login(email.value, password.value)
  isLoading.value = false
  
  if (success) {
    router.push('/')
  } else {
    error.value = 'Invalid email or password'
  }
}

async function handleResetPassword() {
  if (!email.value) {
    error.value = 'Please enter your email address'
    return
  }
  
  isLoading.value = true
  const success = await authStore.resetPassword(email.value)
  isLoading.value = false
  
  if (success) {
    alert('Check your email for password reset instructions')
  }
}
</script>

<template>
  <form @submit.prevent="handleSubmit" class="auth-form">
    <h1 class="form-title">Log In</h1>
    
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
        placeholder="Your password"
        autocomplete="current-password"
        required
      />
      
      <a href="#" class="forgot-password" @click.prevent="handleResetPassword">
        Forgot password?
      </a>
    </div>
    
    <button type="submit" class="btn btn-primary" :disabled="isLoading">
      <span v-if="isLoading">Logging in...</span>
      <span v-else>Log In</span>
    </button>
    
    <div class="form-footer">
      <p>Don't have an account? <router-link to="/register">Create one</router-link></p>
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

.forgot-password {
  display: block;
  text-align: right;
  font-size: 0.875rem;
  margin-top: var(--spacing-1);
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