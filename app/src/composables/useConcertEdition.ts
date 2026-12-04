import { ref } from 'vue'
import { getConcertForEdit } from '@/services/eventService'
import { reinitialiserConcert, useConcertCreation } from '@/composables/useConcertCreation'
import { useTypeBillet } from '@/composables/useTypeBillet'
import { useZones } from '@/composables/useZone'

function datePourChamp(dateIso: string): string {
  const date = new Date(dateIso)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

export function useConcertEdition() {
  const chargementInitial = ref(false)
  const erreur = ref('')
  const {
    titre,
    genre,
    description,
    nomLieu,
    ville,
    ouverturePortes,
    debut,
    fichierAffiche,
    urlAffiche,
    concertIdEdit,
    instructionsPaiement,
  } = useConcertCreation()
  const { zones } = useZones()
  const { typesBillets } = useTypeBillet()

  async function initialiserFormulaire(eventId: string, nouveauConcert: boolean): Promise<void> {
    erreur.value = ''

    try {
      if (!eventId && nouveauConcert && concertIdEdit.value) {
        await reinitialiserConcert()
        zones.value = []
        typesBillets.value = []
        return
      }

      if (!eventId || concertIdEdit.value === eventId) return

      chargementInitial.value = true
      const data = await getConcertForEdit(eventId)
      titre.value = data.event.titre
      genre.value = data.event.genre
      description.value = data.event.description
      nomLieu.value = data.event.lieu.nom
      ville.value = data.event.lieu.ville
      ouverturePortes.value = datePourChamp(data.event.ouverturePortes)
      debut.value = datePourChamp(data.event.debut)
      instructionsPaiement.value = data.event.instructionsPaiement ?? []
      urlAffiche.value = data.event.urlAffiche
      fichierAffiche.value = null
      zones.value = data.zones
      typesBillets.value = data.ticketTypes.map((billet) => ({
        ...billet,
        debutVente: datePourChamp(billet.debutVente),
        finVente: datePourChamp(billet.finVente),
      }))
      concertIdEdit.value = eventId
    } catch (cause) {
      erreur.value = cause instanceof Error
        ? cause.message
        : 'Impossible de préparer le formulaire du concert.'
    } finally {
      chargementInitial.value = false
    }
  }

  return {
    chargementInitial,
    erreur,
    initialiserFormulaire,
  }
}
