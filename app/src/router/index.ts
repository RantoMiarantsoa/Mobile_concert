import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
} from 'vue-router'
import type { Pinia } from 'pinia'
import type { RoleGlobal } from '@/types'
import { useAuthStore } from '@/stores/auth'
import { useRole } from '@/composables/useRole'

import LoginPage from '@/views/auth/LoginPage.vue'
import RegisterPage from '@/views/auth/RegisterPage.vue'
import ForgotPasswordPage from '@/views/auth/ForgotPasswordPage.vue'
import ParticipantHomePage from '@/views/participant/HomePage.vue'
import OrganizerHomePage from '@/views/organizer/HomePage.vue'
import ProfilePage from '@/views/ProfilePage.vue'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    guestOnly?: boolean
    roles?: RoleGlobal[]
  }
}

export function homeForRole(role: RoleGlobal): string {
  if (role === 'organizer' || role === 'admin') return '/organizer'
  if (role === 'scanner') return '/staff'
  return '/participant'
}

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/participant' },
  { path: '/login', component: LoginPage, meta: { guestOnly: true } },
  { path: '/register', component: RegisterPage, meta: { guestOnly: true } },
  { path: '/forgot-password', component: ForgotPasswordPage, meta: { guestOnly: true } },
  {
    path: '/participant',
    component: ParticipantHomePage,
    meta: { requiresAuth: true, roles: ['participant', 'organizer', 'admin', 'scanner'] },
  },
  {
    path: '/participant/events/:eventId',
    component: () => import('@/views/participant/ConcertPage.vue'),
    meta: { requiresAuth: true, roles: ['participant', 'organizer', 'admin', 'scanner'] },
  },
  { path: '/participant/orders/:orderId/payment', component: () => import('@/views/participant/PaymentPage.vue'), meta: { requiresAuth: true, roles: ['participant', 'organizer', 'admin', 'scanner'] } },
  { path: '/participant/tickets', component: () => import('@/views/participant/MyTicketsPage.vue'), meta: { requiresAuth: true, roles: ['participant', 'organizer', 'admin', 'scanner'] } },
  { path: '/participant/tickets/:ticketId', component: () => import('@/views/participant/TicketPage.vue'), meta: { requiresAuth: true, roles: ['participant', 'organizer', 'admin', 'scanner'] } },
  {
    path: '/organizer',
    component: OrganizerHomePage,
    meta: { requiresAuth: true, roles: ['organizer', 'admin'] },
  },
  {
    path: '/staff',
    component: () => import('@/views/staff/ScannerPage.vue'),
    meta: { requiresAuth: true, roles: ['scanner', 'organizer', 'admin'] },
  },
  { path: '/profile', component: ProfilePage, meta: { requiresAuth: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export function createAppRouter(pinia: Pinia) {
  const router = createRouter({ history: createWebHistory(), routes })

  router.beforeEach(async (to) => {
    const authStore = useAuthStore(pinia)
    await authStore.initialize()
    const roleAccess = useRole(pinia)

    if (to.meta.guestOnly && authStore.user) return homeForRole(authStore.role)
    if (to.meta.requiresAuth && !authStore.user) {
      return { path: '/login', query: { redirect: to.fullPath } }
    }
    if (to.meta.roles && !roleAccess.canAccess(to.meta.roles)) {
      return homeForRole(authStore.role)
    }
    return true
  })

  return router
}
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
