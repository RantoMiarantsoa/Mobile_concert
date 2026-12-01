import type { Timestamp } from 'firebase/firestore'
import type { StatutEvenement } from './status'
import type { RoleEquipe } from './user'

export interface Lieu {
  name: string
  city: string
}

export type OperateurPaiement = 'mvola' | 'orange' | 'airtel'

export interface InstructionPaiement {
  operator: OperateurPaiement
  number: string
  holderName: string
}

// events/{eventId}
export interface DocumentEvenement {
  organizerId: string
  title: string
  genre: string
  description: string
  posterUrl: string // image par défaut si vide
  venue: Lieu
  doorsAt: Timestamp
  startsAt: Timestamp
  status: StatutEvenement
  capacity: number // somme des capacités des zones
  totalIssued: number // écrit par les fonctions uniquement
  totalCheckedIn: number // écrit par les fonctions uniquement
  team: Record<string, RoleEquipe> // { uid: 'manager' | 'scanner' }
  paymentInstructions: InstructionPaiement[]
  createdAt: Timestamp
}

// events/{eventId}/zones/{zoneId}
export interface Zone {
  name: string
  capacity: number
  sold: number // écrit par les fonctions uniquement
  reserved: number // écrit par les fonctions uniquement
  color: string
  order: number
}

// events/{eventId}/ticketTypes/{typeId}
export interface TypeBillet {
  name: string
  price: string // en Ariary
  quantity: number // stock total du type
  sold: number // écrit par les fonctions uniquement
  reserved: number // écrit par les fonctions uniquement
  zoneId: string
  saleStart: Timestamp
  saleEnd: Timestamp
  maxPerOrder: number
}

// Places disponibles = minimum du stock du type et de la capacité de la zone
export function availableSeats(type: TypeBillet, zone: Zone): number {
  const typeLeft = type.quantity - type.sold - type.reserved
  const zoneLeft = zone.capacity - zone.sold - zone.reserved
  return Math.max(0, Math.min(typeLeft, zoneLeft))
}
