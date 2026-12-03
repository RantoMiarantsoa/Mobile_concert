import { ref } from 'vue'
import { getConcertByOrga } from '@/services/eventService'
import type { AvecIdentifiant, DocumentEvenement } from '@/types'

export function useConcerts() {
  const concerts = ref<AvecIdentifiant<DocumentEvenement>[]>([])
  const loading = ref(true)
  const error = ref('')

  async function chargerConcerts() {
    loading.value = true
    error.value = ''

    try {
      concerts.value = await getConcertByOrga()
    } catch (cause) {
      error.value = cause instanceof Error
        ? cause.message
        : 'Impossible de charger tes concerts.'
    } finally {
      loading.value = false
    }
  }

  return {
    concerts,
    loading,
    error,
    chargerConcerts
  }

  
}