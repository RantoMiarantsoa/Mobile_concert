
import { computed, reactive, ref, watch } from 'vue'
import { doc, getDoc } from 'firebase/firestore'
import { useRouter } from 'vue-router'

import { db } from '@/firebase/config'

import type {
  DocumentEvenement,
  TypeBillet,
  Zone
} from '@/types/event'

import type { AvecIdentifiant } from '@/types'

import { eventConverter } from '@/firebase/converters'
import { getEventInventory } from '@/services/catalogService'
import { createOrder } from '@/services/orderService'

// --------------------------------------------------
// TYPES AVEC INFORMATIONS DE STOCK
// --------------------------------------------------

type ZoneAvecStock = AvecIdentifiant<Zone> & {
  billetsVendus?: number
  placesReservees?: number
}

type TypeBilletAvecStock = AvecIdentifiant<TypeBillet> & {
  billetsVendus?: number
  placesReservees?: number
}

// --------------------------------------------------
// COMPOSABLE
// --------------------------------------------------

export function useEventDetails(eventId: string) {
  const router = useRouter()

  // ------------------------------------------------
  // ÉTATS
  // ------------------------------------------------

  const event = ref<AvecIdentifiant<DocumentEvenement> | null>(null)

  const zones = ref<ZoneAvecStock[]>([])

  const ticketTypes = ref<TypeBilletAvecStock[]>([])

  const selectedZoneId = ref('')

  const quantities = reactive<Record<string, number>>({})

  const loading = ref(true)
  const submitting = ref(false)

  const error = ref('')
  const errorMessage = ref('')

  // ------------------------------------------------
  // STOCK DISPONIBLE D'UNE ZONE
  // ------------------------------------------------

  function zoneStock(zone: ZoneAvecStock): number {
    return Math.max(
      0,
      zone.capacite -
        (zone.billetsVendus ?? 0) -
        (zone.placesReservees ?? 0)
    )
  }

  // ------------------------------------------------
  // STOCK DISPONIBLE D'UN TYPE DE BILLET
  // ------------------------------------------------

  function stock(type: TypeBilletAvecStock): number {
    const zone = zones.value.find(
      item => item.id === type.idZone
    )

    if (!zone) return 0

    const typeAvailable =
      type.quantite -
      (type.billetsVendus ?? 0) -
      (type.placesReservees ?? 0)

    const zoneAvailable =
      zone.capacite -
      (zone.billetsVendus ?? 0) -
      (zone.placesReservees ?? 0)

    return Math.max(
      0,
      Math.min(typeAvailable, zoneAvailable)
    )
  }

  // ------------------------------------------------
  // VÉRIFIER SI LES VENTES SONT OUVERTES
  // ------------------------------------------------

  function isOnSale(type: TypeBilletAvecStock): boolean {
    const maintenant = Date.now()

    return (
      new Date(type.debutVente).getTime() <= maintenant &&
      new Date(type.finVente).getTime() > maintenant
    )
  }

  // ------------------------------------------------
  // ZONES DISPONIBLES
  // ------------------------------------------------

 function getAvailableZones() {
  // 1. Garder les zones qui ont encore des places
  const zonesDisponibles = zones.value.filter(zone => {
    return zoneStock(zone) > 0
  })

  // 2. Garder les zones qui ont au moins un billet disponible
  const zonesAvecBillets = zonesDisponibles.filter(zone => {
    return ticketTypes.value.some(type => {
      const memeZone = type.idZone === zone.id
      const billetDisponible = stock(type) > 0
      const venteOuverte = isOnSale(type)

      return memeZone && billetDisponible && venteOuverte
    })
  })

  // 3. Trier les zones selon leur ordre
  return zonesAvecBillets.sort((a, b) => {
    return a.ordre - b.ordre
  })
}

  // ------------------------------------------------
  // BILLETS DISPONIBLES DANS LA ZONE SÉLECTIONNÉE
  // ------------------------------------------------

  const availableTicketTypes = computed(() =>
    ticketTypes.value.filter(type =>
      type.idZone === selectedZoneId.value &&
      stock(type) > 0 &&
      isOnSale(type)
    )
  )

  // ------------------------------------------------
  // RÉINITIALISER LES QUANTITÉS AU CHANGEMENT DE ZONE
  // ------------------------------------------------

  watch(selectedZoneId, () => {
    for (const id of Object.keys(quantities)) {
      quantities[id] = 0
    }
  })

  // ------------------------------------------------
  // BILLETS SÉLECTIONNÉS
  // ------------------------------------------------

  const selectedItems = computed(() =>
    availableTicketTypes.value
      .filter(type => (quantities[type.id] ?? 0) > 0)
      .map(type => ({
        typeId: type.id,
        zoneId: type.idZone,
        qty: quantities[type.id]
      }))
  )

  // ------------------------------------------------
  // TOTAL DE LA COMMANDE
  // ------------------------------------------------

  const selectedTotal = computed(() =>
    selectedItems.value.reduce((sum, item) => {
      const type = ticketTypes.value.find(
        ticket => ticket.id === item.typeId
      )

      return sum + Number(type?.prix ?? 0) * item.qty
    }, 0)
  )

  // ------------------------------------------------
  // CHARGER LE CONCERT ET SON INVENTAIRE
  // ------------------------------------------------
const availableZones = computed(() => getAvailableZones())
  async function loadEvent() {
  loading.value = true
  error.value = ''

  try {
    // Récupérer le concert et son inventaire en même temps
    const [snap, inventory] = await Promise.all([
      getDoc(
        doc(db, 'events', eventId).withConverter(eventConverter)
      ),
      getEventInventory(eventId)
    ])

    // Vérifier que le concert existe
    if (!snap.exists()) {
      throw new Error('Ce concert n’est plus disponible.')
    }

    const data = snap.data()

    // Vérifier le statut et la date
    if (
      data.statut !== 'publié' ||
      new Date(data.debut).getTime() <= Date.now()
    ) {
      throw new Error('Ce concert n’est plus disponible.')
    }

    // Enregistrer les informations
    event.value = data
    zones.value = inventory.zones
    ticketTypes.value = inventory.ticketTypes

    // Sélectionner la première zone disponible
    selectedZoneId.value = availableZones.value[0]?.id ?? ''

  } catch (cause) {
    error.value =
      cause instanceof Error &&
      cause.message !== 'Failed to fetch'
        ? cause.message
        : 'Impossible de charger ce concert.'

  } finally {
    loading.value = false
  }
}

  // ------------------------------------------------
  // RÉSERVER LES BILLETS
  // ------------------------------------------------

  async function reserve() {
    if (selectedItems.value.length === 0) return

    submitting.value = true
    errorMessage.value = ''

    try {
      const result = await createOrder({
        eventId,
        items: selectedItems.value
      })

      await router.push(
        `/participant/orders/${result.orderId}/payment`
      )

    } catch (cause) {
      errorMessage.value =
        cause instanceof Error
          ? cause.message
          : 'La réservation a échoué. Réessaie.'

    } finally {
      submitting.value = false
    }
  }

  // ------------------------------------------------
  // RETOURNER LES DONNÉES ET LES FONCTIONS
  // ------------------------------------------------

  return {
    // Données
    event,
    zones,
    ticketTypes,

    // Sélection
    selectedZoneId,
    quantities,

    // États
    loading,
    submitting,
    error,
    errorMessage,

    // Données calculées
 availableZones,

    availableTicketTypes,
    selectedItems,
    selectedTotal,
    
    // Fonctions

    zoneStock,
    stock,
    isOnSale,
    loadEvent,
    reserve
  }
}
