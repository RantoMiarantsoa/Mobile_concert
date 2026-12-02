import type { StatutEvenement } from './status'
import type { RoleEquipe } from './user'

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
  equipe: Record<string, RoleEquipe> // { uid: 'gestionnaire' | 'contrôleur' }
  instructionsPaiement: InstructionPaiement[]
  creeLe: string
}

// events/{eventId}/zones/{zoneId}
export interface Zone {
  nom: string
  capacite: number
  billetsVendus: number // écrit par les fonctions uniquement
  placesReservees: number // écrit par les fonctions uniquement
  couleur: string
  ordre: number
}

// events/{eventId}/ticketTypes/{typeId}
export interface TypeBillet {
  nom: string
  prix: string // en ariary
  quantite: number // stock total du type
  billetsVendus: number // écrit par les fonctions uniquement
  placesReservees: number // écrit par les fonctions uniquement
  idZone: string
  debutVente: string
  finVente: string
  limiteParCommande: number
}

// Places disponibles = minimum du stock du type et de la capacité de la zone
export function placesDisponibles(type: TypeBillet, zone: Zone): number {
  const billetsRestants = type.quantite - type.billetsVendus - type.placesReservees
  const placesRestantes = zone.capacite - zone.billetsVendus - zone.placesReservees
  return Math.max(0, Math.min(billetsRestants, placesRestantes))
}
