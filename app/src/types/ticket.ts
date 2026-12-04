
import type { StatutBillet } from './status'

// tickets/{ticketId}
export interface Billet {
  idCommande: string
  idEvenement: string
  idProprietaire: string
  idTypeBillet: string
  idZone: string
  nomZone: string // copié pour l'affichage
  jetonQR: string // `${ticketId}.${signature}`
  statut: StatutBillet
  titreEvenement?: string
  debutEvenement?: string
  nomTypeBillet?: string
  utiliseLe?: string
  utilisePar?: string // uid du contrôleur
}

export type ResultatScan =
  | 'valide'
  | 'déjà_utilisé'
  | 'invalide'
  | 'événement_incorrect'
  | 'mauvaise_zone'

// events/{eventId}/scanLogs/{logId}
export interface JournalScan {
  idBillet: string
  scannePar: string
  idZone: string
  resultat: ResultatScan
  date: string
}
