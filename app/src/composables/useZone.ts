
import { ref } from 'vue'
import type { AvecIdentifiant, Zone } from '@/types'

type ZoneAvecInventaire = Zone & {
  billetsVendus?: number
  placesReservees?: number
}

const zones = ref<AvecIdentifiant<ZoneAvecInventaire>[]>([])
export function useZones() {

  const nom = ref('')
  const capacite = ref<number | null>(null)
  const couleur = ref('#000000')
  const ordre = ref<number | null>(1)
  const erreur = ref('')

  function creerZone(): AvecIdentifiant<ZoneAvecInventaire> {
    return {
      id: crypto.randomUUID(),
      nom: nom.value.trim(),
      capacite: capacite.value ?? 0,
      couleur: couleur.value,
      ordre: ordre.value ?? zones.value.length + 1
    }
  }

  function estZone(x: unknown): x is AvecIdentifiant<ZoneAvecInventaire>[] {
    return Array.isArray(x) &&
      x.every((zone) =>
        typeof zone.id === 'string' &&
        typeof zone.nom === 'string' &&
        typeof zone.capacite === 'number' &&
        typeof zone.couleur === 'string' &&
        typeof zone.ordre === 'number'
      )
  }

  function ajouterZone() {
    erreur.value = ''

    if (!nom.value.trim()) {
      erreur.value = 'Saisissez un nom pour la zone.'
      return
    }

    if (
      capacite.value === null ||
      !Number.isInteger(capacite.value) ||
      capacite.value <= 0
    ) {
      erreur.value = 'Saisissez une capacité entière supérieure à zéro.'
      return
    }

    if (
      ordre.value !== null &&
      (!Number.isInteger(ordre.value) || ordre.value <= 0)
    ) {
      erreur.value = 'L’ordre doit être un nombre entier supérieur à zéro.'
      return
    }

    zones.value.push(creerZone())

    nom.value = ''
    capacite.value = null
    couleur.value = '#2563eb'
    ordre.value = zones.value.length + 1
  }

  function supprimerZone(index: number) {
    const zone = zones.value[index]
    if (zone && (zone.billetsVendus ?? 0) + (zone.placesReservees ?? 0) > 0) {
      erreur.value = 'Cette zone a des billets vendus ou réservés et ne peut pas être supprimée.'
      return
    }
    zones.value.splice(index, 1)
  }

  return {
    zones,
    nom,
    capacite,
    couleur,
    ordre,
    erreur,
    creerZone,
    estZone,
    ajouterZone,
    supprimerZone
  }
}
