<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const isAuthenticated = computed(() => authStore.isAuthenticated)

function navigateToCompare() {
  router.push('/compare')
}

function navigateToRegister() {
  router.push('/register')
}
</script>

<template>
  <div class="home">
    <section class="hero">
      <div class="hero-content">
        <h1 class="hero-title">Rank Your Favorite Movies</h1>
        <p class="hero-subtitle">
          Create your personal movie ranking system through simple comparisons
        </p>
        <div class="hero-actions">
          <button v-if="isAuthenticated" class="btn btn-primary" @click="navigateToCompare">
            Start Comparing
          </button>
          <button v-else class="btn btn-primary" @click="navigateToRegister">
            Get Started
          </button>
        </div>
      </div>
    </section>
    
    <section class="features">
      <div class="container">
        <h2 class="section-title">How It Works</h2>
        
        <div class="features-grid">
          <div class="feature-card">
            <div class="feature-icon">🔄</div>
            <h3 class="feature-title">Connect Trakt.tv</h3>
            <p class="feature-description">
              Sync your watched movies from Trakt.tv to build your personal movie database
            </p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">⚖️</div>
            <h3 class="feature-title">Compare Movies</h3>
            <p class="feature-description">
              Choose between pairs of movies to establish your preferences
            </p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">📊</div>
            <h3 class="feature-title">Generate Rankings</h3>
            <p class="feature-description">
              See your personalized movie rankings powered by the OpenSkill algorithm
            </p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">📱</div>
            <h3 class="feature-title">Available Anywhere</h3>
            <p class="feature-description">
              Access your rankings from any device with our responsive design
            </p>
          </div>
        </div>
      </div>
    </section>
    
    <section class="cta">
      <div class="container">
        <div class="cta-content">
          <h2 class="cta-title">Ready to Start Ranking?</h2>
          <p class="cta-description">
            Create your account now and discover your true movie preferences
          </p>
          <button v-if="isAuthenticated" class="btn btn-primary" @click="navigateToCompare">
            Start Comparing
          </button>
          <button v-else class="btn btn-primary" @click="navigateToRegister">
            Create Account
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.home {
  padding-bottom: var(--spacing-6);
}

.hero {
  min-height: 500px;
  background: linear-gradient(135deg, var(--color-secondary-dark) 0%, var(--color-primary-dark) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-4);
  margin-bottom: var(--spacing-5);
  margin-top: -16px;
  margin-left: -16px;
  margin-right: -16px;
  
  @media (min-width: 768px) {
    margin-top: -24px;
    margin-left: -24px;
    margin-right: -24px;
  }
  
  @media (min-width: 1024px) {
    margin-top: -32px;
    margin-left: -32px;
    margin-right: -32px;
  }
}

.hero-content {
  max-width: 800px;
  text-align: center;
}

.hero-title {
  font-size: 2.5rem;
  font-weight: 700;
  margin-bottom: var(--spacing-2);
  color: white;
  
  @media (min-width: 768px) {
    font-size: 3.5rem;
  }
}

.hero-subtitle {
  font-size: 1.25rem;
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: var(--spacing-4);
  
  @media (min-width: 768px) {
    font-size: 1.5rem;
  }
}

.hero-actions {
  display: flex;
  justify-content: center;
  gap: var(--spacing-2);
  
  .btn {
    padding: var(--spacing-2) var(--spacing-4);
    font-size: 1.125rem;
  }
}

.features {
  margin-bottom: var(--spacing-6);
}

.section-title {
  text-align: center;
  font-size: 2rem;
  margin-bottom: var(--spacing-4);
  color: var(--color-primary);
}

.features-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--spacing-3);
  
  @media (min-width: 640px) {
    grid-template-columns: repeat(2, 1fr);
  }
  
  @media (min-width: 1024px) {
    grid-template-columns: repeat(4, 1fr);
  }
}

.feature-card {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  padding: var(--spacing-3);
  text-align: center;
  box-shadow: var(--shadow-sm);
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
  
  &:hover {
    transform: translateY(-5px);
    box-shadow: var(--shadow-md);
  }
}

.feature-icon {
  font-size: 2.5rem;
  margin-bottom: var(--spacing-2);
}

.feature-title {
  font-size: 1.25rem;
  margin-bottom: var(--spacing-2);
  color: var(--color-primary);
}

.feature-description {
  color: var(--color-text-secondary);
  font-size: 0.875rem;
}

.cta {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-lg);
  max-width: 1000px;
  margin: 0 auto;
  overflow: hidden;
  box-shadow: var(--shadow-md);
}

.cta-content {
  padding: var(--spacing-4);
  text-align: center;
}

.cta-title {
  font-size: 1.75rem;
  margin-bottom: var(--spacing-2);
  color: var(--color-primary);
}

.cta-description {
  margin-bottom: var(--spacing-3);
  max-width: 600px;
  margin-left: auto;
  margin-right: auto;
}
</style>