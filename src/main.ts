import { createPinia } from 'pinia'
import persistedState from 'pinia-plugin-persistedstate'
import { registerSW } from 'virtual:pwa-register'
import { createApp } from 'vue'
import App from './App.vue'
import '@fontsource-variable/inter'
import './assets/main.scss'
import { router } from './router'

registerSW({ immediate: true })

const pinia = createPinia()
pinia.use(persistedState)

createApp(App).use(pinia).use(router).mount('#app')
