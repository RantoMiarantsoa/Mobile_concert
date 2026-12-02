import type { Timestamp } from 'firebase/firestore'
import type { StatutBillet } from './status'

// tickets/{ticketId}
export interface Billet {
  orderId: string
  eventId: string
  ownerId: string
  typeId: string
  zoneId: string
  zoneName: string // copié pour l'affichage
  qrToken: string // `${ticketId}.${signature}`
  status: StatutBillet
  usedAt?: Timestamp
  usedBy?: string // uid du contrôleur
}

export type ResultatScan = 'ok' | 'already_used' | 'invalid' | 'wrong_event' | 'wrong_zone'

// events/{eventId}/scanLogs/{logId}
export interface JournalScan {
  ticketId: string
  scannedBy: string
  zoneId: string
  result: ResultatScan
  at: Timestamp
}
