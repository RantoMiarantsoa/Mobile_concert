
import type { StatutCommande } from './status'
import type { OperateurPaiement } from './event'

export interface LigneCommande {
  idTypeBillet: string
  idZone: string
  quantite: number
  prixUnitaire: number
}

// orders/{orderId}
export interface Commande {
  idUtilisateur: string
  idEvenement: string
  idOrganisateur: string // copié du concert
  lignes: LigneCommande[]
  montantTotal: number
  modePaiement: OperateurPaiement | null // renseigné à la saisie de la référence
  referencePaiement: string | null
  statut: StatutCommande
  motifRejet?: string
  expireLe: string
  creeLe: string
}
