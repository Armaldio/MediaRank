import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

// Import views
import Home from '../views/Home.vue'
import Compare from '../views/Compare.vue'
import Rankings from '../views/Rankings.vue'
import Profile from '../views/Profile.vue'
import Settings from '../views/Settings.vue'
import Login from '../views/auth/Login.vue'
import Register from '../views/auth/Register.vue'
import TraktCallback from '../views/auth/TraktCallback.vue'
import NotFound from '../views/NotFound.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,
    meta: { requiresAuth: false }
  },
  {
    path: '/compare',
    name: 'Compare',
    component: Compare,
    meta: { requiresAuth: true }
  },
  {
    path: '/rankings',
    name: 'Rankings',
    component: Rankings,
    meta: { requiresAuth: true }
  },
  {
    path: '/profile',
    name: 'Profile',
    component: Profile,
    meta: { requiresAuth: true }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: Settings,
    meta: { requiresAuth: true }
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { guestOnly: true }
  },
  {
    path: '/register',
    name: 'Register',
    component: Register,
    meta: { guestOnly: true }
  },
  {
    path: '/auth/callback',
    name: 'TraktCallback',
    component: TraktCallback
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: NotFound
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  const guestOnly = to.matched.some(record => record.meta.guestOnly)

  // Wait for auth initialization before proceeding
  if (!authStore.isInitialized) {
    authStore.initialize().then(() => {
      checkAuth()
    })
  } else {
    checkAuth()
  }

  function checkAuth() {
    if (requiresAuth && !authStore.isAuthenticated) {
      next('/login')
    } else if (guestOnly && authStore.isAuthenticated) {
      next('/')
    } else {
      next()
    }
  }
})

export default router