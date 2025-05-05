<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'
import { useUserPreferencesStore } from '../../stores/userPreferences'

const router = useRouter()
const authStore = useAuthStore()
const preferencesStore = useUserPreferencesStore()

const isAuthenticated = computed(() => authStore.isAuthenticated)
const mobileMenuOpen = ref(false)

async function handleLogout() {
  await authStore.logout()
  router.push('/login')
}

function toggleMobileMenu() {
  mobileMenuOpen.value = !mobileMenuOpen.value
}

function toggleTheme() {
  preferencesStore.toggleTheme()
}
</script>

<template>
  <header class="navbar">
    <div class="container navbar-container">
      <div class="navbar-logo">
        <router-link to="/">
          <span class="logo-text">MovieRank</span>
        </router-link>
      </div>
      
      <button class="mobile-menu-toggle" @click="toggleMobileMenu">
        <span></span>
        <span></span>
        <span></span>
      </button>
      
      <nav class="navbar-nav" :class="{ active: mobileMenuOpen }">
        <router-link to="/" class="nav-link" @click="mobileMenuOpen = false">Home</router-link>
        
        <template v-if="isAuthenticated">
          <router-link to="/compare" class="nav-link" @click="mobileMenuOpen = false">Compare</router-link>
          <router-link to="/rankings" class="nav-link" @click="mobileMenuOpen = false">Rankings</router-link>
          <router-link to="/profile" class="nav-link" @click="mobileMenuOpen = false">Profile</router-link>
          <router-link to="/settings" class="nav-link" @click="mobileMenuOpen = false">Settings</router-link>
          <a href="#" class="nav-link" @click="handleLogout">Logout</a>
        </template>
        
        <template v-else>
          <router-link to="/login" class="nav-link" @click="mobileMenuOpen = false">Login</router-link>
          <router-link to="/register" class="nav-link btn btn-primary" @click="mobileMenuOpen = false">Register</router-link>
        </template>
        
        <button class="theme-toggle" @click="toggleTheme">
          <span class="icon">🌓</span>
        </button>
      </nav>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.navbar {
  background-color: var(--color-surface);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  position: sticky;
  top: 0;
  z-index: 100;
  transition: all var(--transition-normal);
}

.navbar-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--spacing-2) var(--spacing-2);
}

.navbar-logo {
  a {
    display: flex;
    align-items: center;
    gap: var(--spacing-1);
  }
  
  .logo-text {
    font-weight: 700;
    font-size: 1.5rem;
    color: var(--color-primary);
  }
}

.navbar-nav {
  display: flex;
  align-items: center;
  gap: var(--spacing-3);
  
  @media (max-width: 768px) {
    display: flex;
    flex-direction: column;
    position: fixed;
    top: 64px;
    left: 0;
    width: 100%;
    padding: var(--spacing-2) 0;
    background-color: var(--color-surface);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
    transform: translateY(-100%);
    opacity: 0;
    visibility: hidden;
    transition: all 0.3s ease;
    z-index: 99;
    
    &.active {
      transform: translateY(0);
      opacity: 1;
      visibility: visible;
    }
  }
}

.nav-link {
  color: var(--color-text);
  font-weight: 500;
  position: relative;
  padding: var(--spacing-1);
  transition: color var(--transition-fast);
  
  &:hover, &.router-link-active {
    color: var(--color-primary);
  }
  
  &.router-link-active::after {
    content: '';
    position: absolute;
    bottom: -3px;
    left: 0;
    width: 100%;
    height: 2px;
    background-color: var(--color-primary);
    transform-origin: center;
    animation: navLinkActive 0.2s ease forwards;
  }
  
  &.btn {
    padding: var(--spacing-1) var(--spacing-2);
  }
}

.mobile-menu-toggle {
  display: none;
  flex-direction: column;
  justify-content: space-between;
  width: 30px;
  height: 21px;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0;
  z-index: 100;
  
  span {
    display: block;
    width: 100%;
    height: 3px;
    background-color: var(--color-text);
    border-radius: 3px;
    transition: all 0.3s ease;
  }
  
  @media (max-width: 768px) {
    display: flex;
  }
}

.theme-toggle {
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--color-text);
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-1);
  border-radius: 50%;
  transition: background-color var(--transition-fast);
  
  &:hover {
    background-color: rgba(120, 86, 255, 0.1);
  }
}

@keyframes navLinkActive {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}
</style>