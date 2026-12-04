import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { Timestamp, getFirestore } from 'firebase-admin/firestore'

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Concurrency check is emulator-only. Start Auth, Firestore and Functions emulators first.')
}

const projectId = process.env.GCLOUD_PROJECT || 'demo-mobile-concert'
const app = initializeApp({ projectId })
const db = getFirestore(app)
const apiKey = 'demo-api-key'
const project = projectId
const eventId = `concurrency-${randomUUID()}`
const eventRef = db.collection('events').doc(eventId)
let createdOrderId
const requestCount = 50

try {
  // Remove abandoned fixtures left by an interrupted local run of this script.
  const staleFixtures = await db.collection('events').where('title', '==', 'Concurrency test').get()
  for (const fixture of staleFixtures.docs.filter((doc) => doc.id.startsWith('concurrency-'))) {
    const oldOrders = await db.collection('orders').where('eventId', '==', fixture.id).get()
    const batch = db.batch()
    oldOrders.docs.forEach((order) => batch.delete(order.ref))
    const [zones, types] = await Promise.all([
      fixture.ref.collection('zones').get(),
      fixture.ref.collection('ticketTypes').get(),
    ])
    zones.docs.forEach((doc) => batch.delete(doc.ref))
    types.docs.forEach((doc) => batch.delete(doc.ref))
    batch.delete(fixture.ref)
    await batch.commit()
  }

  const login = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'participant@concert.test', password: 'ConcertDemo!123', returnSecureToken: true }),
  })
  if (!login.ok) throw new Error(`Auth Emulator login failed: ${await login.text()}`)
  const { idToken } = await login.json()

  const now = Date.now()
  await eventRef.set({
    organizerId: 'demo-organizer', title: 'Concurrency test', genre: 'Test', description: '', posterUrl: '',
    venue: { name: 'Emulator', city: 'Antananarivo' },
    doorsAt: Timestamp.fromMillis(now + 86_400_000), startsAt: Timestamp.fromMillis(now + 90_000_000),
    status: 'publié', capacity: 1, totalIssued: 0, totalCheckedIn: 0, team: {}, paymentInstructions: [],
    createdAt: Timestamp.now(),
  })
  await eventRef.collection('zones').doc('last-seat').set({ name: 'Dernière place', capacity: 1, sold: 0, reserved: 0, color: '#123456', order: 1 })
  await eventRef.collection('ticketTypes').doc('last-ticket').set({
    name: 'Dernier billet', price: 1000, quantity: 1, sold: 0, reserved: 0, zoneId: 'last-seat',
    saleStart: Timestamp.fromMillis(now - 60_000), saleEnd: Timestamp.fromMillis(now + 60_000), maxPerOrder: 1,
  })
  await eventRef.collection('ticketTypes').doc('other-ticket').set({
    name: 'Autre billet de la même zone', price: 1500, quantity: 1, sold: 0, reserved: 0, zoneId: 'last-seat',
    saleStart: Timestamp.fromMillis(now - 60_000), saleEnd: Timestamp.fromMillis(now + 60_000), maxPerOrder: 1,
  })

  const responses = await Promise.all(Array.from({ length: requestCount }, () => fetch(`http://127.0.0.1:5001/${project}/us-central1/createOrder`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { eventId, items: [{ typeId: 'last-ticket', zoneId: 'last-seat', qty: 1 }] } }),
    signal: AbortSignal.timeout(60_000),
  }).then(async (response) => ({ ok: response.ok, body: await response.json() }))))

  const successes = responses.filter((response) => response.ok && response.body.result?.orderId)
  const failures = responses.filter((response) => !response.ok || response.body.error)
  assert.equal(successes.length, 1, `Expected exactly one winner from two requests, got ${successes.length}; response errors: ${JSON.stringify(failures.map((x) => x.body.error))}`)
  createdOrderId = successes[0].body.result.orderId

  const [zone, ticketType] = await Promise.all([
    eventRef.collection('zones').doc('last-seat').get(),
    eventRef.collection('ticketTypes').doc('last-ticket').get(),
  ])
  assert.equal(zone.data().reserved, 1, 'Zone reservation count must stay at one')
  assert.equal(ticketType.data().reserved, 1, 'Ticket type reservation count must stay at one')
  await db.collection('orders').doc(createdOrderId).delete()
  createdOrderId = undefined
  await Promise.all([
    eventRef.collection('zones').doc('last-seat').update({ reserved: 0 }),
    eventRef.collection('ticketTypes').doc('last-ticket').update({ reserved: 0 }),
  ])
  const groupedResponse = await fetch(`http://127.0.0.1:5001/${project}/us-central1/createOrder`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data: { eventId, items: [
      { typeId: 'last-ticket', zoneId: 'last-seat', qty: 1 },
      { typeId: 'other-ticket', zoneId: 'last-seat', qty: 1 },
    ] } }),
    signal: AbortSignal.timeout(60_000),
  })
  assert.equal(groupedResponse.ok, false, 'Two ticket types must not exceed their shared zone capacity')
  const [zoneAfterGroupedRequest, firstType, secondType] = await Promise.all([
    eventRef.collection('zones').doc('last-seat').get(),
    eventRef.collection('ticketTypes').doc('last-ticket').get(),
    eventRef.collection('ticketTypes').doc('other-ticket').get(),
  ])
  assert.equal(zoneAfterGroupedRequest.data().reserved, 0)
  assert.equal(firstType.data().reserved, 0)
  assert.equal(secondType.data().reserved, 0)
  console.log(`PASS: 1 of ${requestCount} simultaneous requests reserved the only seat; grouped types did not exceed their shared zone capacity.`)
} finally {
  if (createdOrderId) await db.collection('orders').doc(createdOrderId).delete()
  await Promise.all([
    eventRef.collection('zones').doc('last-seat').delete(),
    eventRef.collection('ticketTypes').doc('last-ticket').delete(),
    eventRef.collection('ticketTypes').doc('other-ticket').delete(),
    eventRef.delete(),
  ])
  await app.delete()
}
