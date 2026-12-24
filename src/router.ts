import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import Compare from './views/Compare.vue'
import Login from './views/Login.vue'
import Profile from './views/Profile.vue'
import Progress from './views/Progress.vue'
import Rankings from './views/Rankings.vue'
import Settings from './views/Settings.vue'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: Compare },
    { path: '/rankings', component: Rankings },
    { path: '/progress', component: Progress },
    { path: '/profile', component: Profile },
    { path: '/settings', component: Settings },
    { path: '/login', component: Login, meta: { guest: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.initialize()
  if (!auth.user && !to.meta.guest) return '/login'
  if (auth.user && to.meta.guest) return '/'
})
