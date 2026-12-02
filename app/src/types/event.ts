import type { StatutEvenement } from './status'

export interface Lieu {
  nom: string
  ville: string
}

export type OperateurPaiement = 'mvola' | 'orange' | 'airtel'

export interface InstructionPaiement {
  operateur: OperateurPaiement
  numero: string
  titulaire: string
}

// events/{eventId}
export interface DocumentEvenement {
  organisateurId: string
  titre: string
  genre: string
  description: string
  urlAffiche: string // image par défaut si vide
  lieu: Lieu
  ouverturePortes: string
  debut: string
  statut: StatutEvenement
  capacite: number // somme des capacités des zones
  totalBilletsEmis: number // écrit par les fonctions uniquement
  totalEntreesControlees: number // écrit par les fonctions uniquement
  instructionsPaiement: InstructionPaiement[]
  creeLe: string
}

// events/{eventId}/zones/{zoneId}
export interface Zone {
  nom: string
  capacite: number
  couleur: string
  ordre: number
}

// events/{eventId}/ticketTypes/{typeId}
export interface TypeBillet {
  nom: string
  prix: string // en ariary
  quantite: number // stock total du type
  idZone: string
  debutVente: string
  finVente: string
  limiteParCommande: number
}


