
import { ref } from 'vue'
import type { TypeBillet } from '@/types'

type TypeBilletAvecInventaire = TypeBillet & {
  id?: string
  billetsVendus?: number
  placesReservees?: number
}

const typesBillets = ref<TypeBilletAvecInventaire[]>([])

export function useTypeBillet() {

  const nom = ref('')
  const prix = ref('')
  const quantite = ref<number | null>(null)
  const idZone = ref('')
  const debutVente = ref('')
  const finVente = ref('')
  const limiteParCommande = ref<number | null>(1)
  const erreur = ref('')

  function creerTypeBillet(): TypeBilletAvecInventaire {
    return {
      nom: nom.value.trim(),
      prix: Number(prix.value),
      quantite: quantite.value ?? 0,
      idZone: idZone.value,
      debutVente: debutVente.value,
      finVente: finVente.value,
      limiteParCommande: limiteParCommande.value ?? 1
    }
  }

  function estTypeBillet(x: unknown): x is TypeBilletAvecInventaire[] {
    return Array.isArray(x) &&
      x.every((billet) =>
        typeof billet.nom === 'string' &&
        typeof billet.prix === 'number' &&
        typeof billet.quantite === 'number' &&
        typeof billet.idZone === 'string' &&
        typeof billet.debutVente === 'string' &&
        typeof billet.finVente === 'string' &&
        typeof billet.limiteParCommande === 'number'
      )
  }

  function ajouterTypeBillet() {
    erreur.value = ''

    if (!nom.value.trim()) {
      erreur.value = 'Saisissez un nom pour le billet.'
      return
    }

    if (!prix.value.trim() || !Number.isFinite(Number(prix.value)) || Number(prix.value) <= 0) {
  erreur.value = 'Saisissez un prix valide supérieur à zéro.'
  return
}

    if (
      quantite.value === null ||
      !Number.isInteger(quantite.value) ||
      quantite.value <= 0
    ) {
      erreur.value = 'Saisissez une quantité entière supérieure à zéro.'
      return
    }

    if (!idZone.value) {
      erreur.value = 'Sélectionnez une zone.'
      return
    }

    if (
      limiteParCommande.value === null ||
      !Number.isInteger(limiteParCommande.value) ||
      limiteParCommande.value <= 0
    ) {
      erreur.value = 'La limite par commande doit être un entier positif.'
      return
    }

    if (
      debutVente.value &&
      finVente.value &&
      debutVente.value >= finVente.value
    ) {
      erreur.value = 'La fin de vente doit être après le début de vente.'
      return
    }

    typesBillets.value.push(creerTypeBillet())

    nom.value = ''
    prix.value = ''
    quantite.value = null
    idZone.value = ''
    debutVente.value = ''
    finVente.value = ''
    limiteParCommande.value = 1
  }

  function supprimerTypeBillet(index: number) {
    const billet = typesBillets.value[index]
    if (billet && (billet.billetsVendus ?? 0) + (billet.placesReservees ?? 0) > 0) {
      erreur.value = 'Ce type de billet a des ventes ou des réservations et ne peut pas être supprimé.'
      return
    }
    typesBillets.value.splice(index, 1)
  }

  return {
    typesBillets,
    nom,
    prix,
    quantite,
    idZone,
    debutVente,
    finVente,
    limiteParCommande,
    erreur,
    creerTypeBillet,
    estTypeBillet,
    ajouterTypeBillet,
    supprimerTypeBillet
  }
}
