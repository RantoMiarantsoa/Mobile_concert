import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Role helper is emulator-only; set FIREBASE_AUTH_EMULATOR_HOST first.')
}

const [uid, role, eventId] = process.argv.slice(2)
if (!uid || !['organizer', 'scanner', 'participant'].includes(role)) {
  throw new Error('Usage: npm run set-role -- <uid> <organizer|scanner|participant> [eventId]')
}
if (role === 'scanner' && !eventId) {
  throw new Error('A scanner must be assigned to a concert: provide eventId.')
}

const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-mobile-concert' })
const auth = getAuth(app)
const user = await auth.getUser(uid)
await auth.setCustomUserClaims(uid, { role })

if (role === 'scanner') {
  const db = getFirestore(app)
  await db.collection('events').doc(eventId).update({ [`team.${uid}`]: 'scanner' })
}

console.log(`Set test role ${role} for ${user.email || uid}${eventId ? ` on ${eventId}` : ''}.`)
