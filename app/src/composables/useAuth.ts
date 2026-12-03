import { ref } from 'vue'
import type { User } from 'firebase/auth'
import type { RoleGlobal, RoleDemande, UtilisateurApplication } from '@/types'
import {
  chargerProfilApplication,
  connecter,
  deconnecter,
  inscrire,
  modifierProfil,
  reinitialiserMotDePasse,
  suivreAuthentification,
} from '@/services/api'
import { auth } from '@/firebase/config'

const user = ref<User | null>(null)
const role = ref<RoleGlobal>('participant')
const profile = ref<UtilisateurApplication | null>(null)
const initialized = ref(false)
const error = ref('')

let initialization: Promise<void> | undefined
let generation = 0

function roleDepuisClaim(value: unknown): RoleGlobal | null {
  if (value === 'participant') return 'participant'
  if (value === 'organisateur' || value === 'organizer') return 'organisateur'
  if (value === 'admin' || value === 'administrateur') return 'admin'
  if (value === 'scanner' || value === 'controleur') return 'scanner'
  return null
}

async function synchroniserUtilisateur(currentUser: User | null): Promise<void> {
  const version = ++generation
  user.value = currentUser
  profile.value = null
  role.value = 'participant'
  error.value = ''

  if (currentUser) {
    try {
      const [token, profil] = await Promise.all([
        currentUser.getIdTokenResult(),
        chargerProfilApplication(currentUser.uid),
      ])
      if (version !== generation) return
      profile.value = profil
      role.value =
        roleDepuisClaim(token.claims.role) ??
        profil?.roleDemande ??
        'participant'
    } catch (cause: unknown) {
      if (version !== generation) return
      error.value =
        cause instanceof Error
          ? cause.message
          : 'Impossible de charger le profil utilisateur.'
    }
  }

  if (version === generation) initialized.value = true
}

function initialize(): Promise<void> {
  if (!initialization) {
    let resolveInitial: (() => void) | undefined
    initialization = new Promise<void>((resolve) => {
      resolveInitial = resolve
    })

    suivreAuthentification((currentUser) => {
      void synchroniserUtilisateur(currentUser).then(() => resolveInitial?.())
    })
  }

  return initialization
}

async function login(email: string, password: string): Promise<void> {
  const signedInUser = await connecter(email, password)
  await synchroniserUtilisateur(signedInUser)
}

async function register(input: {
  email: string
  password: string
  displayName: string
  phone: string
  role: RoleDemande
}): Promise<void> {
  const registeredUser = await inscrire(
    input.email,
    input.password,
    input.displayName,
    input.phone,
    input.role,
  )
  await synchroniserUtilisateur(registeredUser)
}

async function logout(): Promise<void> {
  await deconnecter()
  await synchroniserUtilisateur(null)
}

async function resetPassword(email: string): Promise<void> {
  await reinitialiserMotDePasse(email)
}

async function saveProfile(input: {
  displayName: string
  phone: string
}): Promise<void> {
  const updatedProfile = await modifierProfil(input)
  profile.value = updatedProfile
  if (auth.currentUser) {
    await synchroniserUtilisateur(auth.currentUser)
  }
}

export function useAuth() {
  return {
    user,
    role,
    profile,
    initialized,
    error,
    initialize,
    login,
    register,
    logout,
    resetPassword,
    saveProfile,
  }
}
