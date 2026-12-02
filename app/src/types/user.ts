

// Rôle global : porté par les custom claims Firebase Auth, pas par Firestore.
export type RoleGlobal = 'organisateur' | 'administrateur'

export type RoleDemande = 'participant' | 'organisateur'

// users/{uid}
export interface UtilisateurApplication {
  nomAffiche: string
  adresseCourriel: string
  telephone: string
  roleDemande: RoleDemande
  creeLe: string
}
