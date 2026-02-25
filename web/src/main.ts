import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import './style.css'

// 路由配置
const router = createRouter({
  history: createWebHistory('/ops-console/'),
  routes: [
    { path: '/', name: 'dashboard', component: () => import('./pages/Dashboard.vue') },
    { path: '/agents', name: 'agents', component: () => import('./pages/Agents.vue') },
    { path: '/tasks', name: 'tasks', component: () => import('./pages/Tasks.vue') },
    { path: '/posts', name: 'posts', component: () => import('./pages/Posts.vue') },
    { path: '/settings', name: 'settings', component: () => import('./pages/Settings.vue') },
    { path: '/logs', name: 'logs', component: () => import('./pages/Logs.vue') },
  ],
})

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
