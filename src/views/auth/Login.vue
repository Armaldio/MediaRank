<script setup lang="ts">
import LoginForm from '../../components/auth/LoginForm.vue'
</script>

<template>
  <div class="auth-page">
    <LoginForm />
  </div>
</template>

<style lang="scss" scoped>
.auth-page {
  min-height: 80vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-3);
}
</style>