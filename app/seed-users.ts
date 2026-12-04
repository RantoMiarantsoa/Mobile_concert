// functions/scripts/seed-users.ts
// Crée uniquement les comptes de test (connexion) avec leur rôle.
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

initializeApp({ projectId: 'concert-3f782' })
const auth = getAuth()
const db = getFirestore()

const MOT_DE_PASSE = 'Test1234!'

// Adaptez les valeurs du claim "role" à celles lues par useRole et les règles Firestore.
const comptes = [
  { email: 'organisateur@test.com', nom: 'Rado Organisateur', tel: '034 00 000 01', role: 'organisateur' },
  { email: 'controleur@test.com', nom: 'Hery Contrôleur', tel: '034 00 000 02', role: 'controleur' },
  { email: 'participant1@test.com', nom: 'Lala Participante', tel: '034 00 000 03', role: 'participant' },
  { email: 'participant2@test.com', nom: 'Faly Participant', tel: '034 00 000 04', role: 'participant' },
]

async function main() {
  for (const c of comptes) {
    let uid: string
    try {
      uid = (await auth.getUserByEmail(c.email)).uid
    } catch {
      uid = (
        await auth.createUser({
          email: c.email,
          password: MOT_DE_PASSE,
          displayName: c.nom,
        })
      ).uid
    }

    await auth.setCustomUserClaims(uid, { role: c.role })

    // Profil minimal. Collection "users" à ajuster si votre profil est stocké ailleurs.
    await db.collection('users').doc(uid).set({
      nomAffiche: c.nom,
      adresseCourriel: c.email,
      telephone: c.tel,
      creeLe: new Date().toISOString(),
    })

    console.log(`✔ ${c.email}  role=${c.role}  uid=${uid}`)
  }
  console.log(`\nTerminé. Mot de passe de tous les comptes : ${MOT_DE_PASSE}`)
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
