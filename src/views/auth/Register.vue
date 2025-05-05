<script setup lang="ts">
import RegisterForm from '../../components/auth/RegisterForm.vue'
</script>

<template>
  <div class="auth-page">
    <RegisterForm />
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