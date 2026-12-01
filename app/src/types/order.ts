import type { Timestamp } from 'firebase/firestore'
import type { StatutCommande } from './status'
import type { OperateurPaiement } from './event'

export interface LigneCommande {
  typeId: string
  zoneId: string
  qty: number
  unitPrice: number
}

// orders/{orderId}
export interface Commande {
  userId: string
  eventId: string
  organizerId: string // copié du concert
  items: LigneCommande[]
  total: number
  paymentMethod: OperateurPaiement | null // renseigné à la saisie de la référence
  paymentRef: string | null
  status: StatutCommande
  rejectReason?: string
  expiresAt: Timestamp
  createdAt: Timestamp
}
