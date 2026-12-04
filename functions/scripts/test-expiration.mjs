import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { Timestamp, getFirestore } from 'firebase-admin/firestore'
import { expirePendingOrders } from '../lib/orderExpiration.js'

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Expiration check is emulator-only. Start Firestore Emulator first.')
}

const projectId = process.env.GCLOUD_PROJECT || 'demo-mobile-concert'
const app = initializeApp({ projectId })
const db = getFirestore(app)
const eventId = `expiration-${randomUUID()}`
const orderId = randomUUID()
const eventRef = db.collection('events').doc(eventId)
const orderRef = db.collection('orders').doc(orderId)

try {
  await eventRef.set({ title: 'Expiration test', organizerId: 'demo-organizer' })
  await eventRef.collection('zones').doc('zone').set({ name: 'Test', capacity: 5, sold: 0, reserved: 2 })
  await eventRef.collection('ticketTypes').doc('type').set({ name: 'Test', quantity: 5, sold: 0, reserved: 2, zoneId: 'zone' })
  await orderRef.set({
    userId: 'demo-participant', eventId, organizerId: 'demo-organizer',
    items: [{ typeId: 'type', zoneId: 'zone', qty: 2, unitPrice: 1000 }],
    total: 2000, paymentMethod: null, paymentRef: null,
    status: 'paiement_en_attente', expiresAt: Timestamp.fromMillis(Date.now() - 60_000),
    createdAt: Timestamp.now(),
  })

  await expirePendingOrders(db)
  const [orderAfterFirstPass, zoneAfterFirstPass, typeAfterFirstPass] = await Promise.all([
    orderRef.get(), eventRef.collection('zones').doc('zone').get(), eventRef.collection('ticketTypes').doc('type').get(),
  ])
  assert.equal(orderAfterFirstPass.data().status, 'expirée')
  assert.equal(zoneAfterFirstPass.data().reserved, 0)
  assert.equal(typeAfterFirstPass.data().reserved, 0)

  await expirePendingOrders(db)
  const [orderAfterSecondPass, zoneAfterSecondPass, typeAfterSecondPass] = await Promise.all([
    orderRef.get(), eventRef.collection('zones').doc('zone').get(), eventRef.collection('ticketTypes').doc('type').get(),
  ])
  assert.equal(orderAfterSecondPass.data().status, 'expirée')
  assert.equal(zoneAfterSecondPass.data().reserved, 0, 'A repeat run must not free the same reservation twice')
  assert.equal(typeAfterSecondPass.data().reserved, 0, 'A repeat run must not free the same reservation twice')
  console.log('PASS: expired order released type and zone reservations exactly once.')
} finally {
  await Promise.all([
    orderRef.delete(),
    eventRef.collection('zones').doc('zone').delete(),
    eventRef.collection('ticketTypes').doc('type').delete(),
    eventRef.delete(),
  ])
  await app.delete()
}
