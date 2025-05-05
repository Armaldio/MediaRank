<script setup lang="ts">
defineProps({
  transparent: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <div class="loading-overlay" :class="{ transparent }">
    <div class="loader">
      <div class="film-strip">
        <div class="frame" v-for="n in 5" :key="n"></div>
      </div>
      <p class="loading-text">Loading...</p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: var(--color-background);
  z-index: 1000;
  
  &.transparent {
    background-color: rgba(18, 18, 18, 0.7);
  }
}

.loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-2);
}

.film-strip {
  display: flex;
  animation: slideFilm 1.5s infinite linear;
  
  .frame {
    width: 24px;
    height: 32px;
    margin: 0 4px;
    background-color: var(--color-primary);
    position: relative;
    
    &::before, &::after {
      content: '';
      position: absolute;
      width: 8px;
      height: 8px;
      background-color: var(--color-background);
      border-radius: 0;
    }
    
    &::before {
      top: -4px;
      left: 8px;
    }
    
    &::after {
      bottom: -4px;
      left: 8px;
    }
  }
}

.loading-text {
  font-size: 1rem;
  color: var(--color-primary);
  font-weight: 500;
}

@keyframes slideFilm {
  0% {
    transform: translateX(-20px);
  }
  100% {
    transform: translateX(20px);
  }
}
</style>