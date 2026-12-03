
import { ref } from 'vue'
import { getOrdersForOrganizerEvent } from '@/services/organizerOrderService'
import type { AvecIdentifiant, Commande } from '@/types'

export function useEventOrders(eventId: string) {

  // Liste des commandes
  const orders = ref<Array<AvecIdentifiant<Commande>>>([])

  // État du chargement
  const loading = ref(false)

  // Message d'erreur
  const error = ref('')

  // Récupérer les commandes de l'événement
  async function loadOrders() {
    loading.value = true
    error.value = ''

    try {
      orders.value = await getOrdersForOrganizerEvent(eventId)

    } catch (cause) {
      error.value =
        cause instanceof Error
          ? cause.message
          : 'Impossible de récupérer les commandes.'

    } finally {
      loading.value = false
    }
  }

  return {
    orders,
    loading,
    error,
    loadOrders
  }
}
