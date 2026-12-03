

// Rôle global : porté par les custom claims Firebase Auth, pas par Firestore.
// `scanner` sert au profil de démonstration; les droits réels restent limités à l'équipe du concert.
export type RoleGlobal = 'participant' | 'organisateur' | 'admin' | 'scanner'

export type RoleDemande = 'participant' | 'organisateur'

// users/{uid}
export interface UtilisateurApplication {
  nomAffiche: string
  adresseCourriel: string
  telephone: string
  roleDemande: RoleDemande
  creeLe: string
}
