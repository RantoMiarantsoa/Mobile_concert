
import { ref, watch } from 'vue'
import type { Zone, TypeBillet, InstructionPaiement, DocumentEvenement } from '@/types'
import { lire, ecrire } from '@/services/stockage'

// 1. Données partagées entre toutes les pages
const titre = ref('')
const genre = ref('')
const description = ref('')
const nomLieu = ref('')
const ville = ref('')
const ouverturePortes = ref('')
const debut = ref('')
const urlAffiche = ref('')
const fichierAffiche = ref<File | null>(null)
const zones = ref<Record<string, Zone>>({})
const typesBillet = ref<TypeBillet[]>([])
const instructionsPaiement = ref<InstructionPaiement[]>([])

// 2. Type représentant toutes les données du concert
interface DonneesConcert {
  titre: string
  genre: string
  description: string
  nomLieu: string
  ville: string
  ouverturePortes: string
  debut: string
  urlAffiche:string
  zones: Record<string, Zone>
  typesBillet: TypeBillet[]
  instructionsPaiement: InstructionPaiement[]
}

function estDocumentEvenement(x: unknown): x is DocumentEvenement {
  if (typeof x !== 'object' || x === null) {
    return false
  }

  const donnees = x as Record<string, unknown>

  if (typeof donnees.lieu !== 'object' || donnees.lieu === null) {
    return false
  }

  const lieu = donnees.lieu as Record<string, unknown>

  return (
    typeof donnees.organisateurId === 'string' &&
    typeof donnees.titre === 'string' &&
    typeof donnees.genre === 'string' &&
    typeof donnees.description === 'string' &&
    typeof donnees.urlAffiche === 'string' &&
    typeof donnees.capacite === 'number' &&
    typeof donnees.debut === 'string' &&
    typeof donnees.ouverturePortes === 'string' &&
    typeof donnees.statut === 'string' &&
    typeof donnees.creeLe === 'string' &&
    typeof lieu.nom === 'string' &&
    typeof lieu.ville === 'string'
  )
}
// 3. Vérification des données restaurées
function estConcert(x: unknown): x is DonneesConcert {
  if (typeof x !== 'object' || x === null) {
    return false
  }

  const donnees = x as Record<string, unknown>

  return (
    typeof donnees.titre === 'string' &&
    typeof donnees.genre === 'string' &&
    typeof donnees.description === 'string' &&
    typeof donnees.nomLieu === 'string' &&
    typeof donnees.ville === 'string' &&
    typeof donnees.ouverturePortes === 'string' &&
    typeof donnees.debut === 'string' &&
    typeof donnees.zones === 'object' &&
    typeof donnees.urlAffiche ==='string'&&
    donnees.zones !== null &&
    Array.isArray(donnees.typesBillet) &&
    Array.isArray(donnees.instructionsPaiement)
  )
}

// 4. Restaurer les données enregistrées
export async function restaurerConcert(): Promise<void> {
  const concertEnCours = await lire<DonneesConcert | null>(
    'concert',
    null,
    (x): x is DonneesConcert => estConcert(x)
  )

  if (concertEnCours === null) {
    return
  }

  titre.value = concertEnCours.titre
  genre.value = concertEnCours.genre
  description.value = concertEnCours.description
  nomLieu.value = concertEnCours.nomLieu
  ville.value = concertEnCours.ville
  ouverturePortes.value = concertEnCours.ouverturePortes
  debut.value = concertEnCours.debut
  zones.value = concertEnCours.zones
  typesBillet.value = concertEnCours.typesBillet
  instructionsPaiement.value = concertEnCours.instructionsPaiement
  urlAffiche.value = concertEnCours.urlAffiche

  // 5. Sauvegarder automatiquement les modifications
  watch(
    [
      titre,
      genre,
      description,
      nomLieu,
      ville,
      ouverturePortes,
      debut,
      zones,
      typesBillet,
      instructionsPaiement,
      urlAffiche
    ],
    async () => {
      await ecrire('concert', {
        titre: titre.value,
        genre: genre.value,
        description: description.value,
        nomLieu: nomLieu.value,
        ville: ville.value,
        ouverturePortes: ouverturePortes.value,
        debut: debut.value,
        zones: zones.value,
        typesBillet: typesBillet.value,
        instructionsPaiement: instructionsPaiement.value,
        urlAffiche:urlAffiche.value
      })
    },
    { deep: true }
  )
}

// 6. Réinitialiser après la création du concert
export async function reinitialiserConcert(): Promise<void> {
  titre.value = ''
  genre.value = ''
  description.value = ''
  nomLieu.value = ''
  ville.value = ''
  ouverturePortes.value = ''
  debut.value = ''
  zones.value = {}
  typesBillet.value = []
  instructionsPaiement.value = []
urlAffiche.value = ''
fichierAffiche.value = null
  await ecrire('concert', null)
}

// 7. Composable
export function useConcertCreation() {
  return {
    titre,
    genre,
    description,
    nomLieu,
    ville,
    ouverturePortes,
    debut,
    zones,
    typesBillet,
    instructionsPaiement,
    urlAffiche,
    fichierAffiche
  }
}
