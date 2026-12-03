import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  type User,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
  Timestamp,
} from 'firebase/firestore'

import { auth, db } from '@/firebase/config'
import type {
  RoleDemande,
  UtilisateurApplication,
} from '@/types'

export async function connecter(
  adresseCourriel: string,
  motDePasse: string,
): Promise<User> {
  const resultat = await signInWithEmailAndPassword(
    auth,
    adresseCourriel.trim(),
    motDePasse,
  )

  return resultat.user
}

export function deconnecter(): Promise<void> {
  return signOut(auth)
}

export function suivreAuthentification(
  callback: (utilisateur: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback)
}

export async function chargerNomAffiche(uid: string): Promise<string | null> {
  const profil = await chargerProfilApplication(uid)
  return profil?.nomAffiche ?? null
}

export async function chargerProfilApplication(
  uid: string,
): Promise<UtilisateurApplication | null> {
  const snapshot = await getDoc(doc(db, 'users', uid))
  if (!snapshot.exists()) return null

  const donnees = snapshot.data()
  const nom = donnees.nomAffiche ?? donnees.displayName
  const courriel = donnees.adresseCourriel ?? donnees.email
  const telephone = donnees.telephone ?? donnees.phone
  const dateCreation = donnees.creeLe ?? donnees.createdAt
  const roleDemande: RoleDemande =
    donnees.roleDemande === 'organisateur' ||
    donnees.roleDemande === 'organizer'
      ? 'organisateur'
      : 'participant'

  return {
    nomAffiche: typeof nom === 'string' ? nom : '',
    adresseCourriel: typeof courriel === 'string' ? courriel : '',
    telephone: typeof telephone === 'string' ? telephone : '',
    roleDemande,
    creeLe:
      dateCreation instanceof Timestamp
        ? dateCreation.toDate().toISOString()
        : typeof dateCreation === 'string'
          ? dateCreation
          : '',
  }
}

export async function inscrire(
  adresseCourriel: string,
  motDePasse: string,
  nomAffiche: string,
  telephone: string,
  roleDemande: RoleDemande,
): Promise<User> {
  const resultat = await createUserWithEmailAndPassword(
    auth,
    adresseCourriel.trim(),
    motDePasse,
  )

  const profil: UtilisateurApplication = {
    nomAffiche: nomAffiche.trim(),
    adresseCourriel: adresseCourriel.trim(),
    telephone: telephone.trim(),
    roleDemande,
    creeLe: new Date().toISOString(),
  }

  await setDoc(doc(db, 'users', resultat.user.uid), profil)
  return resultat.user
}

export function reinitialiserMotDePasse(adresseCourriel: string): Promise<void> {
  return sendPasswordResetEmail(auth, adresseCourriel.trim())
}

export async function modifierProfil(input: {
  displayName: string
  phone: string
}): Promise<UtilisateurApplication> {
  const utilisateur = auth.currentUser
  if (!utilisateur) throw new Error('Connectez-vous pour modifier votre profil.')

  const profilExistant = await chargerProfilApplication(utilisateur.uid)
  if (!profilExistant) throw new Error('Le profil utilisateur est introuvable.')

  const profil: UtilisateurApplication = {
    ...profilExistant,
    nomAffiche: input.displayName.trim(),
    telephone: input.phone.trim(),
  }

  await updateProfile(utilisateur, { displayName: profil.nomAffiche })
  await setDoc(doc(db, 'users', utilisateur.uid), profil)
  return profil
}

