import { computed } from 'vue'
import type { RoleGlobal } from '@/types'
import { useAuth } from '@/composables/useAuth'

export function homeForRole(role: RoleGlobal): string {
  if (role === 'organisateur' || role === 'admin') return '/organizer'
  if (role === 'scanner') return '/staff'
  return '/participant'
}

export function useRole() {
  const { role } = useAuth()

  return {
    role: computed(() => role.value),
    isParticipant: computed(() => role.value === 'participant'),
    isOrganizer: computed(() => role.value === 'organisateur' || role.value === 'admin'),
    isScanner: computed(() => role.value === 'scanner'),
    canAccess: (allowedRoles: RoleGlobal[]) => allowedRoles.includes(role.value),
  }
}
