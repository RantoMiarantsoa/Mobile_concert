import type { Timestamp } from 'firebase/firestore'

// Rôle global : porté par les custom claims Firebase Auth, pas par Firestore.
// `scanner` sert au profil de démonstration; les droits réels restent limités à l'équipe du concert.
export type RoleGlobal = 'participant' | 'organizer' | 'admin' | 'scanner'

// Rôle dans un concert : stocké dans events.team
export type RoleEquipe = 'manager' | 'scanner'

// users/{uid}
export interface UtilisateurApplication {
  displayName: string
  email: string
  phone: string
  createdAt: Timestamp
}
