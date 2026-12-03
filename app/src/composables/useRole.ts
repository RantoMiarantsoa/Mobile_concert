import { computed } from 'vue'
import type { Pinia } from 'pinia'
import type { RoleGlobal } from '@/types'
import { useAuthStore } from '@/stores/auth'

export function useRole(pinia?: Pinia) {
  const authStore = useAuthStore(pinia)
  const role = computed(() => authStore.role)

  return {
    role,
    isParticipant: computed(() => role.value === 'participant'),
    isOrganizer: computed(() => role.value === 'organizer' || role.value === 'admin'),
    isScanner: computed(() => role.value === 'scanner'),
    canAccess: (allowedRoles: RoleGlobal[]) => allowedRoles.includes(role.value),
  }
}
