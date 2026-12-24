<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const email = ref('')
const password = ref('')
const creating = ref(false)
const busy = ref(false)
const message = ref('')

async function submit() {
  busy.value = true
  message.value = ''
  try {
    if (!creating.value) await auth.signIn(email.value, password.value)
    else if (!(await auth.signUp(email.value, password.value))) {
      message.value = 'Check your inbox'
      return
    }
    await router.push('/')
  } catch (error) {
    message.value = error instanceof Error ? error.message : 'Sign in failed'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="login">
    <img src="/icon.svg" alt="" width="72" height="72" />
    <h1>MovieRank</h1>
    <form class="stack" @submit.prevent="submit">
      <input
        v-model="email"
        class="input"
        type="email"
        autocomplete="email"
        placeholder="Email"
        aria-label="Email"
        required
      />
      <input
        v-model="password"
        class="input"
        type="password"
        :autocomplete="creating ? 'new-password' : 'current-password'"
        placeholder="Password"
        aria-label="Password"
        minlength="6"
        required
      />
      <button class="button" :disabled="busy">{{ creating ? 'Create account' : 'Sign in' }}</button>
      <p v-if="message" role="alert">{{ message }}</p>
    </form>
    <button class="button ghost" @click="creating = !creating">
      {{ creating ? 'Sign in' : 'Create account' }}
    </button>
  </section>
</template>
