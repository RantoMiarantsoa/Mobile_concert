import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initializeApp } from 'firebase-admin/app'
import { Timestamp, getFirestore } from 'firebase-admin/firestore'

for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
  if (!process.env[name]) throw new Error(`Sprint 3 check is emulator-only. Set ${name}.`)
}
const projectId = process.env.GCLOUD_PROJECT || 'demo-mobile-concert'
const app = initializeApp({ projectId })
const db = getFirestore(app)
const eventId = `sprint3-${randomUUID()}`
const otherEventId = `${eventId}-other`
const apiKey = 'demo-api-key'

async function signIn(email) {
  const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'ConcertDemo!123', returnSecureToken: true }),
  })
  if (!response.ok) throw new Error(`Auth Emulator login failed: ${await response.text()}`)
  return (await response.json()).idToken
}

async function callFunction(name, idToken, data) {
  const response = await fetch(`http://127.0.0.1:5001/${projectId}/us-central1/${name}`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ data }),
  })
  return { ok: response.ok, body: await response.json() }
}

async function addEvent(id, title) {
  const ref = db.collection('events').doc(id)
  const now = Date.now()
  await ref.set({
    organizerId: 'demo-organizer', title, genre: 'Test', description: '', posterUrl: '',
    venue: { name: 'Salle test', city: 'Antananarivo' },
    doorsAt: Timestamp.fromMillis(now + 86_400_000), startsAt: Timestamp.fromMillis(now + 90_000_000),
    status: 'publié', capacity: 5, totalIssued: 0, totalCheckedIn: 0,
    team: { 'demo-scanner': 'scanner' }, paymentInstructions: [
      { operator: 'mvola', number: '034 00 000 00', holderName: 'Compte de démonstration' },
      { operator: 'orange', number: '032 00 000 00', holderName: 'Compte de démonstration' },
    ], createdAt: Timestamp.now(),
  })
  await ref.collection('zones').doc('zone').set({ name: 'Fosse', capacity: 5, sold: 0, reserved: 0, color: '#123456', order: 1 })
  await ref.collection('ticketTypes').doc('type').set({
    name: 'Standard', price: 20000, quantity: 5, sold: 0, reserved: 0, zoneId: 'zone',
    saleStart: Timestamp.fromMillis(now - 60_000), saleEnd: Timestamp.fromMillis(now + 60_000), maxPerOrder: 5,
  })
}

async function cleanEvent(id) {
  const eventRef = db.collection('events').doc(id)
  const [orders, tickets, paymentRefs, zones, types, logs] = await Promise.all([
    db.collection('orders').where('eventId', '==', id).get(),
    db.collection('tickets').where('eventId', '==', id).get(),
    db.collection('paymentRefs').where('eventId', '==', id).get(),
    eventRef.collection('zones').get(), eventRef.collection('ticketTypes').get(), eventRef.collection('scanLogs').get(),
  ])
  const batch = db.batch()
  for (const page of [orders, tickets, paymentRefs, zones, types, logs]) page.docs.forEach((document) => batch.delete(document.ref))
  batch.delete(eventRef)
  await batch.commit()
}

try {
  await Promise.all([addEvent(eventId, 'Sprint 3 test'), addEvent(otherEventId, 'Sprint 3 autre concert')])
  const [participant, organizer, scanner] = await Promise.all([
    signIn('participant@concert.test'), signIn('organizer@concert.test'), signIn('scanner@concert.test'),
  ])

  const firstOrderCall = await callFunction('createOrder', participant, { eventId, items: [{ typeId: 'type', zoneId: 'zone', qty: 2 }] })
  assert.equal(firstOrderCall.ok, true, `createOrder failed: ${JSON.stringify(firstOrderCall.body)}`)
  const firstOrderId = firstOrderCall.body.result.orderId
  const firstRef = await callFunction('submitPaymentRef', participant, { orderId: firstOrderId, paymentMethod: 'mvola', paymentRef: 'SPRINT3-REF-001' })
  assert.equal(firstRef.body.result?.status, 'validation_en_attente')

  const secondOrderCall = await callFunction('createOrder', participant, { eventId, items: [{ typeId: 'type', zoneId: 'zone', qty: 1 }] })
  assert.equal(secondOrderCall.ok, true, `second createOrder failed: ${JSON.stringify(secondOrderCall.body)}`)
  const secondOrderId = secondOrderCall.body.result.orderId
  const duplicateRef = await callFunction('submitPaymentRef', participant, { orderId: secondOrderId, paymentMethod: 'mvola', paymentRef: ' sprint3-ref-001 ' })
  assert.equal(duplicateRef.ok, false, 'A reused payment reference must be rejected')
  assert.equal(duplicateRef.body.error?.status, 'ALREADY_EXISTS')
  const secondRef = await callFunction('submitPaymentRef', participant, { orderId: secondOrderId, paymentMethod: 'orange', paymentRef: 'SPRINT3-REF-002' })
  assert.equal(secondRef.body.result?.status, 'validation_en_attente')

  const unauthorizedConfirm = await callFunction('confirmPayment', participant, { orderId: firstOrderId })
  assert.equal(unauthorizedConfirm.ok, false, 'A participant must not confirm their own payment')
  assert.equal(unauthorizedConfirm.body.error?.status, 'PERMISSION_DENIED')
  const confirmed = await callFunction('confirmPayment', organizer, { orderId: firstOrderId })
  assert.equal(confirmed.ok, true, `confirmPayment failed: ${JSON.stringify(confirmed.body)}`)
  const ticketIds = confirmed.body.result.ticketIds
  assert.equal(ticketIds.length, 2)
  const confirmedAgain = await callFunction('confirmPayment', organizer, { orderId: firstOrderId })
  assert.deepEqual(confirmedAgain.body.result.ticketIds, ticketIds, 'Confirming twice must return the same tickets')
  const tickets = await Promise.all(ticketIds.map((id) => db.collection('tickets').doc(id).get()))
  assert.ok(tickets.every((ticket) => ticket.data()?.status === 'valide' && ticket.data()?.qrToken.includes('.')))
  const [zoneAfterConfirm, typeAfterConfirm] = await Promise.all([
    db.doc(`events/${eventId}/zones/zone`).get(), db.doc(`events/${eventId}/ticketTypes/type`).get(),
  ])
  assert.equal(zoneAfterConfirm.data().sold, 2)
  assert.equal(zoneAfterConfirm.data().reserved, 1)
  assert.equal(typeAfterConfirm.data().sold, 2)
  assert.equal(typeAfterConfirm.data().reserved, 1)

  const rejected = await callFunction('rejectPayment', organizer, { orderId: secondOrderId, reason: 'Transfert non reçu' })
  assert.equal(rejected.body.result?.status, 'rejetée')
  const rejectedAgain = await callFunction('rejectPayment', organizer, { orderId: secondOrderId, reason: 'Nouvel essai' })
  assert.equal(rejectedAgain.body.result?.status, 'rejetée')
  const [zoneAfterReject, typeAfterReject] = await Promise.all([
    db.doc(`events/${eventId}/zones/zone`).get(), db.doc(`events/${eventId}/ticketTypes/type`).get(),
  ])
  assert.equal(zoneAfterReject.data().reserved, 0)
  assert.equal(typeAfterReject.data().reserved, 0)
  assert.equal(zoneAfterReject.data().sold, 2)

  const token = tickets[0].data().qrToken
  const participantScan = await callFunction('validateTicket', participant, { eventId, qrToken: tickets[1].data().qrToken })
  assert.equal(participantScan.body.error?.status, 'PERMISSION_DENIED', 'A participant must not scan tickets')
  const concurrentScans = await Promise.all([
    callFunction('validateTicket', scanner, { eventId, qrToken: token }),
    callFunction('validateTicket', scanner, { eventId, qrToken: token }),
  ])
  assert.deepEqual(concurrentScans.map((scan) => scan.body.result?.result).sort(), ['already_used', 'ok'])
  const duplicateScan = concurrentScans.find((scan) => scan.body.result?.result === 'already_used')
  assert.ok(duplicateScan.body.result.usedAt)
  const organizerScan = await callFunction('validateTicket', organizer, { eventId, qrToken: tickets[1].data().qrToken })
  assert.equal(organizerScan.body.result?.result, 'ok', 'The event organizer may scan their own event')
  const invalidScan = await callFunction('validateTicket', scanner, { eventId, qrToken: `${token.slice(0, -1)}${token.endsWith('0') ? '1' : '0'}` })
  assert.equal(invalidScan.body.result?.result, 'invalid')
  const wrongEventScan = await callFunction('validateTicket', scanner, { eventId: otherEventId, qrToken: tickets[1].data().qrToken })
  assert.equal(wrongEventScan.body.result?.result, 'wrong_event')

  const [scanLogs, wrongEventLogs, eventAfterScan] = await Promise.all([
    db.collection('events').doc(eventId).collection('scanLogs').get(),
    db.collection('events').doc(otherEventId).collection('scanLogs').get(),
    db.doc(`events/${eventId}`).get(),
  ])
  assert.equal(scanLogs.size, 4)
  assert.equal(wrongEventLogs.size, 1, 'The wrong-event attempt must be logged under the event selected by the scanner')
  assert.equal(eventAfterScan.data().totalCheckedIn, 2)
  console.log('PASS: duplicate payment refs rejected; confirm/reject idempotent; organizer and assigned scanner access verified; concurrent, forged and wrong-event scans handled and logged.')
} finally {
  await Promise.all([cleanEvent(eventId), cleanEvent(otherEventId)])
  await app.delete()
}
