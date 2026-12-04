import { createRouter, createWebHistory } from '@ionic/vue-router'
import type { RouteRecordRaw } from 'vue-router'
import type { RoleGlobal } from '@/types'
import { useAuth } from '@/composables/useAuth'
import { homeForRole, useRole } from '@/composables/useRole'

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

const participantRoles: RoleGlobal[] = ['participant', 'organisateur', 'admin', 'scanner']
const organizerRoles: RoleGlobal[] = ['organisateur', 'admin']

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: LoginPage, meta: { guestOnly: true } },
  { path: '/register', component: RegisterPage, meta: { guestOnly: true } },
  { path: '/forgot-password', component: ForgotPasswordPage, meta: { guestOnly: true } },
  {
    path: '/participant',
    component: ParticipantHomePage,
    meta: { requiresAuth: true, roles: participantRoles },
  },
  {
    path: '/participant/events/:eventId',
    component: () => import('@/views/participant/ConcertPage.vue'),
    meta: { requiresAuth: true, roles: participantRoles },
  },
  {
    path: '/participant/orders/:orderId/payment',
    component: () => import('@/views/participant/PaymentPage.vue'),
    meta: { requiresAuth: true, roles: participantRoles },
  },
  {
    path: '/participant/tickets',
    component: () => import('@/views/participant/MyTicketsPage.vue'),
    meta: { requiresAuth: true, roles: participantRoles },
  },
  {
    path: '/participant/tickets/:ticketId',
    component: () => import('@/views/participant/TicketPage.vue'),
    meta: { requiresAuth: true, roles: participantRoles },
  },
  {
    path: '/organizer',
    component: OrganizerHomePage,
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  {
    path: '/organizer/order/:eventId',
    component: () => import('@/views/organizer/Commande.vue'),
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  {
    path: '/concert/:concertId/edit',
    redirect: (to) => ({
      path: '/concert/concertInsert',
      query: { eventId: to.params.concertId },
    }),
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  {
    path: '/staff',
    component: () => import('@/views/staff/ScannerPage.vue'),
    meta: { requiresAuth: true, roles: ['scanner', 'organisateur', 'admin'] },
  },
  { path: '/profile', component: ProfilePage, meta: { requiresAuth: true } },
  {
    path: '/concert/concertInsert',
    component: () => import('@/views/ConcertInfo.vue'),
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  {
    path: '/concert/zones',
    component: () => import('@/views/ConcertZone.vue'),
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  {
    path: '/concert/typeBillet',
    component: () => import('@/views/Billet.vue'),
    meta: { requiresAuth: true, roles: organizerRoles },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
  
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuth()
  await auth.initialize()
  const roleAccess = useRole()

  if (to.meta.guestOnly && auth.user.value) return homeForRole(auth.role.value)
  if (to.meta.requiresAuth && !auth.user.value) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.roles && !roleAccess.canAccess(to.meta.roles)) {
    return homeForRole(auth.role.value)
  }
  return true
})

export { homeForRole }
export default router
