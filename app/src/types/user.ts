import type { Timestamp } from 'firebase/firestore'

// Rôle global : porté par les custom claims Firebase Auth, pas par Firestore.
export type RoleGlobal = 'organizer' | 'admin'

// Rôle dans un concert : stocké dans events.team
export type RoleEquipe = 'manager' | 'scanner'

// users/{uid}
export interface UtilisateurApplication {
  displayName: string
  email: string
  phone: string
  createdAt: Timestamp
}
