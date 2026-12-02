import { createRouter, createWebHistory } from '@ionic/vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/concert/concertInsert'
  },
  {
    path: '/concert/concertInsert',
    component: () => import('@/views/ConcertInfo.vue')
  },
  {
    path: '/concert/zones',
    component: () => import('@/views/ConcertZone.vue')
  },
  {
    path:'/concert/typeBillet',
    component: () => import('@/views/Billet.vue')
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router