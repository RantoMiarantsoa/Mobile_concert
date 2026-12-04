import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'

const projectId = 'demo-mobile-concert'
let environment

before(async () => {
  const rules = await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8')
  environment = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080, rules },
  })

  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'events', 'published-event'), {
      organizerId: 'organizer-1',
      status: 'publié',
      totalIssued: 0,
      totalCheckedIn: 0,
      team: { 'scanner-1': 'scanner' },
    })
    await setDoc(doc(db, 'events', 'draft-event'), {
      organizerId: 'organizer-1',
      status: 'brouillon',
      totalIssued: 0,
      totalCheckedIn: 0,
      team: {},
    })
    await setDoc(doc(db, 'events', 'legacy-published-event'), {
      organisateurId: 'organizer-1',
      statut: 'publié',
      totalIssued: 0,
      totalCheckedIn: 0,
      team: {},
    })
    await setDoc(doc(db, 'events/published-event/ticketTypes/type-1'), {
      name: 'Standard',
      price: 20000,
      quantity: 10,
      sold: 0,
      reserved: 0,
      zoneId: 'zone-1',
    })
    await setDoc(doc(db, 'events/published-event/zones/zone-stocked'), {
      name: 'Balcon',
      capacity: 10,
      sold: 3,
      reserved: 2,
    })
    await setDoc(doc(db, 'events/published-event/ticketTypes/type-stocked'), {
      name: 'VIP',
      price: 50000,
      quantity: 10,
      sold: 3,
      reserved: 2,
      zoneId: 'zone-stocked',
    })
    await setDoc(doc(db, 'orders', 'buyer-order'), {
      userId: 'buyer-1',
      eventId: 'published-event',
      organizerId: 'organizer-1',
      status: 'paiement_en_attente',
    })
    await setDoc(doc(db, 'orders', 'other-order'), {
      userId: 'buyer-2',
      eventId: 'published-event',
      organizerId: 'organizer-1',
      status: 'paiement_en_attente',
    })
    await setDoc(doc(db, 'tickets', 'buyer-ticket'), {
      ownerId: 'buyer-1', eventId: 'published-event', status: 'valide', qrToken: 'signed-token',
    })
    await setDoc(doc(db, 'tickets', 'other-ticket'), {
      ownerId: 'buyer-2', eventId: 'published-event', status: 'valide', qrToken: 'other-token',
    })
    await setDoc(doc(db, 'events/published-event/scanLogs', 'scan-1'), {
      ticketId: 'buyer-ticket', scannedBy: 'scanner-1', result: 'ok',
    })
    await setDoc(doc(db, 'paymentRefs', 'private-index'), { orderId: 'buyer-order' })
  })
})

after(async () => {
  await environment?.cleanup()
})

test('un visiteur lit un concert publié, mais pas un brouillon', async () => {
  const db = environment.unauthenticatedContext().firestore()
  await assertSucceeds(getDoc(doc(db, 'events', 'published-event')))
  await assertFails(getDoc(doc(db, 'events', 'draft-event')))
})

test('un visiteur peut lister les concerts publiés au format historique', async () => {
  const db = environment.unauthenticatedContext().firestore()
  const concerts = await assertSucceeds(
    getDocs(query(collection(db, 'events'), where('statut', '==', 'publié'))),
  )

  assert.ok(concerts.docs.some((concert) => concert.id === 'legacy-published-event'))
})

test('le propriétaire organisateur peut modifier le contenu de son concert', async () => {
  const db = environment.authenticatedContext('organizer-1', {
    role: 'organizer',
    email: 'organizer@concert.test',
  }).firestore()
  await assertSucceeds(updateDoc(doc(db, 'events', 'published-event'), { title: 'Concert édité' }))
})

test('les règles protègent la capacité, la quantité et la zone des billets déjà engagés', async () => {
  const db = environment.authenticatedContext('organizer-1', {
    role: 'organizer',
  }).firestore()

  await assertFails(updateDoc(doc(db, 'events/published-event/zones/zone-stocked'), {
    capacity: 4,
  }))
  await assertFails(updateDoc(doc(db, 'events/published-event/ticketTypes/type-stocked'), {
    quantity: 4,
  }))
  await assertFails(updateDoc(doc(db, 'events/published-event/ticketTypes/type-stocked'), {
    zoneId: 'zone-1',
  }))
})

test('un participant ne peut pas écrire commandes, billets ni compteurs de stock', async () => {
  const db = environment.authenticatedContext('buyer-1', {
    role: 'participant',
    email: 'buyer@concert.test',
  }).firestore()

  await assertFails(setDoc(doc(db, 'orders', 'forged-order'), { userId: 'buyer-1' }))
  await assertFails(setDoc(doc(db, 'tickets', 'forged-ticket'), { ownerId: 'buyer-1' }))
  await assertFails(updateDoc(doc(db, 'events/published-event/ticketTypes/type-1'), { sold: 1 }))
})

test('un participant lit sa commande, mais pas celle d’un autre', async () => {
  const db = environment.authenticatedContext('buyer-1', {
    role: 'participant',
    email: 'buyer@concert.test',
  }).firestore()

  await assertSucceeds(getDoc(doc(db, 'orders', 'buyer-order')))
  await assertFails(getDoc(doc(db, 'orders', 'other-order')))
})

test('un participant lit uniquement ses billets; le contrôleur lit le journal sans accéder au billet', async () => {
  const buyerDb = environment.authenticatedContext('buyer-1', { role: 'participant' }).firestore()
  const scannerDb = environment.authenticatedContext('scanner-1', { role: 'scanner' }).firestore()

  await assertSucceeds(getDoc(doc(buyerDb, 'tickets', 'buyer-ticket')))
  await assertFails(getDoc(doc(buyerDb, 'tickets', 'other-ticket')))
  await assertSucceeds(getDoc(doc(scannerDb, 'events/published-event/scanLogs/scan-1')))
  await assertFails(getDoc(doc(scannerDb, 'tickets', 'buyer-ticket')))
  await assertFails(getDoc(doc(buyerDb, 'paymentRefs', 'private-index')))
})
