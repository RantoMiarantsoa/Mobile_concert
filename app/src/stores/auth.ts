import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore'
import { auth, db } from '@/firebase/config'
import type { RoleGlobal, UtilisateurApplication } from '@/types'

const roles = new Set<RoleGlobal>(['participant', 'organizer', 'admin', 'scanner'])

function roleFromClaims(value: unknown): RoleGlobal {
  return typeof value === 'string' && roles.has(value as RoleGlobal)
    ? (value as RoleGlobal)
    : 'participant'
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const role = ref<RoleGlobal>('participant')
  const profile = ref<UtilisateurApplication | null>(null)
  const initialized = ref(false)
  let unsubscribe: Unsubscribe | undefined
  let initializing: Promise<void> | undefined

  function initialize(): Promise<void> {
    if (initialized.value) return Promise.resolve()
    if (initializing) return initializing

    initializing = new Promise((resolve) => {
      unsubscribe ??= onAuthStateChanged(auth, async (currentUser) => {
        user.value = currentUser
        profile.value = null
        role.value = 'participant'

        if (currentUser) {
          try {
            const token = await currentUser.getIdTokenResult()
            role.value = roleFromClaims(token.claims.role)
            const snapshot = await getDoc(doc(db, 'users', currentUser.uid))
            if (snapshot.exists()) {
              const data = snapshot.data()
              profile.value = {
                displayName: data.displayName ?? currentUser.displayName ?? '',
                email: data.email ?? currentUser.email ?? '',
                phone: data.phone ?? '',
                createdAt: data.createdAt,
              }
            }
          } catch (error) {
            console.error('Unable to load the signed-in profile.', error)
          }
        }

        initialized.value = true
        resolve()
      })
    })

    return initializing
  }

  async function register(input: {
    email: string
    password: string
    displayName: string
    phone: string
  }): Promise<void> {
    const credential = await createUserWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password,
    )
    await updateProfile(credential.user, { displayName: input.displayName.trim() })
    await setDoc(doc(db, 'users', credential.user.uid), {
      displayName: input.displayName.trim(),
      email: credential.user.email,
      phone: input.phone.trim(),
      createdAt: serverTimestamp(),
    })
    user.value = credential.user
    role.value = 'participant'
    profile.value = {
      displayName: input.displayName.trim(),
      email: credential.user.email ?? input.email.trim(),
      phone: input.phone.trim(),
      createdAt: Timestamp.now(),
    }
    initialized.value = true
  }

  async function login(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(auth, email.trim(), password)
    await initialize()
    // Claims assigned by the local role script must be refreshed after sign-in.
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdTokenResult(true)
      role.value = roleFromClaims(token.claims.role)
    }
  }

  async function logout(): Promise<void> {
    await signOut(auth)
    user.value = null
    profile.value = null
    role.value = 'participant'
  }

  async function resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim())
  }

  async function saveProfile(input: { displayName: string; phone: string }): Promise<void> {
    if (!auth.currentUser) throw new Error('Connecte-toi pour modifier ton profil.')
    const displayName = input.displayName.trim()
    const phone = input.phone.trim()
    await updateProfile(auth.currentUser, { displayName })
    await setDoc(doc(db, 'users', auth.currentUser.uid), {
      displayName,
      email: auth.currentUser.email,
      phone,
      createdAt: profile.value?.createdAt ?? serverTimestamp(),
    }, { merge: true })
    profile.value = {
      displayName,
      email: auth.currentUser.email ?? '',
      phone,
      createdAt: profile.value?.createdAt ?? Timestamp.now(),
    }
  }

  return {
    user,
    role,
    profile,
    initialized,
    initialize,
    register,
    login,
    logout,
    resetPassword,
    saveProfile,
  }
})
