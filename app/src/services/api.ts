import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  type User,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  setDoc,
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
  const profil = await getDoc(doc(db, 'users', uid))
  const nomAffiche = profil.data()?.nomAffiche
  return typeof nomAffiche === 'string' ? nomAffiche : null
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

