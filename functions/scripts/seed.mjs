import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Seed is emulator-only. Start Auth and Firestore emulators first.')
}

const projectId = process.env.GCLOUD_PROJECT || 'demo-mobile-concert'
const app = initializeApp({ projectId })
const auth = getAuth(app)
const db = getFirestore(app)

async function ensureUser(uid, email, displayName, role) {
  let user
  try {
    user = await auth.getUser(uid)
  } catch {
    user = await auth.createUser({
      uid,
      email,
      password: 'ConcertDemo!123',
      displayName,
      emailVerified: true,
    })
  }
  await auth.setCustomUserClaims(uid, { role })
  await db.collection('users').doc(uid).set({
    displayName,
    email,
    phone: '',
    roleDemande: role === 'organizer' ? 'organisateur' : role === 'scanner' ? 'participant' : 'participant',
    createdAt: FieldValue.serverTimestamp(),
  }, { merge: true })
  return user
}

const organizer = await ensureUser('demo-organizer', 'organizer@concert.test', 'Demo Organisateur', 'organizer')
const participant = await ensureUser('demo-participant', 'participant@concert.test', 'Demo Participant', 'participant')
const scanner = await ensureUser('demo-scanner', 'scanner@concert.test', 'Demo Contrôleur', 'scanner')

const now = new Date()
const doorsAt = new Date(now)
doorsAt.setDate(doorsAt.getDate() + 7)
doorsAt.setHours(18, 0, 0, 0)
const startsAt = new Date(doorsAt)
startsAt.setHours(20, 0, 0, 0)
const saleStart = new Date(now)
saleStart.setHours(saleStart.getHours() - 1)
const saleEnd = new Date(doorsAt)

const eventRef = db.collection('events').doc('demo-concert')
await eventRef.set({
  organizerId: organizer.uid,
  title: 'Concert de démonstration',
  genre: 'Afrobeat',
  description: 'Événement de démonstration pour l’émulateur Firebase.',
  posterUrl: '',
  venue: { name: 'Salle de test', city: 'Antananarivo' },
  doorsAt: Timestamp.fromDate(doorsAt),
  startsAt: Timestamp.fromDate(startsAt),
  status: 'publié',
  capacity: 150,
  totalIssued: 0,
  totalCheckedIn: 0,
  team: { [scanner.uid]: 'scanner' },
  paymentInstructions: [
    { operator: 'mvola', number: '034 00 000 00', holderName: 'Compte fictif de test' },
  ],
  createdAt: Timestamp.fromDate(now),
}, { merge: true })

await eventRef.collection('zones').doc('fosse').set({
  name: 'Fosse', capacity: 100, sold: 0, reserved: 0, color: '#E84A5F', order: 1,
})
await eventRef.collection('zones').doc('vip').set({
  name: 'VIP', capacity: 50, sold: 0, reserved: 0, color: '#F3B61F', order: 2,
})
await eventRef.collection('ticketTypes').doc('fosse-standard').set({
  name: 'Standard Fosse', price: 25000, quantity: 100, sold: 0, reserved: 0,
  zoneId: 'fosse', saleStart: Timestamp.fromDate(saleStart),
  saleEnd: Timestamp.fromDate(saleEnd), maxPerOrder: 5,
})
await eventRef.collection('ticketTypes').doc('vip-early').set({
  name: 'Early VIP', price: 50000, quantity: 50, sold: 0, reserved: 0,
  zoneId: 'vip', saleStart: Timestamp.fromDate(saleStart),
  saleEnd: Timestamp.fromDate(saleEnd), maxPerOrder: 4,
})

console.log('Seeded demo-concert, Fosse/VIP, ticket types and test Auth users.')
console.log('Test email passwords are local-only: ConcertDemo!123')
console.log(`Participant UID: ${participant.uid}`)
