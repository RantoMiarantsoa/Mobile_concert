import { randomUUID } from 'node:crypto'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { expirePendingOrders } from './orderExpiration'
import { db } from './shared/admin'

const ORDER_TTL_MS = 15 * 60 * 1000
const MAX_ITEMS_PER_ORDER = 10
const PENDING_STATUSES = ['paiement_en_attente', 'validation_en_attente'] as const

interface CreateOrderInput {
  eventId: string
  items: Array<{ typeId: string; zoneId: string; qty: number }>
}

function fail(code: 'invalid-argument' | 'failed-precondition' | 'resource-exhausted' | 'not-found', message: string): never {
  throw new HttpsError(code, message)
}

export const createOrder = onCall<CreateOrderInput>(async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Connecte-toi pour réserver.')
  const { eventId, items } = request.data ?? {}
  if (typeof eventId !== 'string' || !eventId.trim() || !Array.isArray(items) || items.length === 0) {
    fail('invalid-argument', 'Événement et billets requis.')
  }

  // Combine repeated type/zone lines before applying per-type and per-zone limits.
  const quantities = new Map<string, { typeId: string; zoneId: string; qty: number }>()
  for (const item of items) {
    if (!item || typeof item.typeId !== 'string' || !item.typeId.trim()
      || typeof item.zoneId !== 'string' || !item.zoneId.trim()
      || !Number.isSafeInteger(item.qty) || item.qty <= 0) {
      fail('invalid-argument', 'Chaque quantité doit être un entier positif.')
    }
    const key = `${item.typeId}\u0000${item.zoneId}`
    const prior = quantities.get(key)
    quantities.set(key, { typeId: item.typeId, zoneId: item.zoneId, qty: (prior?.qty ?? 0) + item.qty })
  }
  const lines = [...quantities.values()]
  const totalQty = lines.reduce((sum, line) => sum + line.qty, 0)
  if (totalQty > MAX_ITEMS_PER_ORDER) fail('invalid-argument', `Maximum ${MAX_ITEMS_PER_ORDER} billets par commande.`)

  const eventRef = db.collection('events').doc(eventId)
  const orderRef = db.collection('orders').doc(randomUUID())
  const typeRefs = lines.map((line) => eventRef.collection('ticketTypes').doc(line.typeId))
  const zoneIds = [...new Set(lines.map((line) => line.zoneId))]
  const zoneRefs = zoneIds.map((id) => eventRef.collection('zones').doc(id))
  const expiresAt = Timestamp.fromMillis(Date.now() + ORDER_TTL_MS)

  const result = await db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef)
    if (!eventSnap.exists) fail('not-found', 'Concert introuvable.')
    const event = eventSnap.data()!
    if (event.status !== 'publié' || event.startsAt.toMillis() <= Date.now()) {
      fail('failed-precondition', 'Ce concert ne prend pas de réservations.')
    }

    const pendingQuery = db.collection('orders')
      .where('userId', '==', uid)
      .where('status', 'in', [...PENDING_STATUSES])
      .where('expiresAt', '>', Timestamp.now())
      .limit(3)
    const [pendingSnap, ...stockSnaps] = await Promise.all([
      tx.get(pendingQuery),
      ...typeRefs.map((ref) => tx.get(ref)),
      ...zoneRefs.map((ref) => tx.get(ref)),
    ])
    if (pendingSnap.size >= 3) fail('resource-exhausted', 'Tu as déjà trois commandes en attente.')
    const typeSnaps = stockSnaps.slice(0, typeRefs.length)
    const zoneSnaps = stockSnaps.slice(typeRefs.length)
    const types = new Map(typeSnaps.map((snap) => [snap.id, snap.data()!]))
    const zones = new Map(zoneSnaps.map((snap) => [snap.id, snap.data()!]))
    const zoneDemand = new Map<string, number>()
    let total = 0
    const orderItems = lines.map((line) => {
      const type = types.get(line.typeId)
      const zone = zones.get(line.zoneId)
      if (!type || !zone) fail('not-found', 'Type de billet ou zone introuvable.')
      if (type.zoneId !== line.zoneId) fail('failed-precondition', 'Ce billet ne correspond pas à la zone choisie.')
      const now = Date.now()
      if (type.saleStart.toMillis() > now || type.saleEnd.toMillis() <= now) {
        fail('failed-precondition', 'La vente de ce billet est fermée.')
      }
      if (!Number.isSafeInteger(type.maxPerOrder) || line.qty > type.maxPerOrder) {
        fail('invalid-argument', `La limite pour « ${type.name} » est ${type.maxPerOrder}.`)
      }
      if (!Number.isSafeInteger(type.price) || type.price < 0
        || !Number.isSafeInteger(type.quantity) || type.quantity < 0
        || !Number.isSafeInteger(type.sold) || type.sold < 0
        || !Number.isSafeInteger(type.reserved) || type.reserved < 0
        || !Number.isSafeInteger(zone.capacity) || zone.capacity < 0
        || !Number.isSafeInteger(zone.sold) || zone.sold < 0
        || !Number.isSafeInteger(zone.reserved) || zone.reserved < 0) {
        fail('failed-precondition', 'Stock ou prix du billet invalide.')
      }
      const available = Math.max(0, Math.min(
        type.quantity - type.sold - type.reserved,
        zone.capacity - zone.sold - zone.reserved,
      ))
      if (available < line.qty) fail('resource-exhausted', `Il ne reste pas assez de places en ${zone.name}.`)
      zoneDemand.set(line.zoneId, (zoneDemand.get(line.zoneId) ?? 0) + line.qty)
      total += type.price * line.qty
      return { typeId: line.typeId, zoneId: line.zoneId, qty: line.qty, unitPrice: type.price }
    })
    for (const [zoneId, demand] of zoneDemand) {
      const zone = zones.get(zoneId)!
      if (zone.capacity - zone.sold - zone.reserved < demand) {
        fail('resource-exhausted', `Il ne reste pas assez de places en ${zone.name}.`)
      }
    }

    typeRefs.forEach((ref, index) => tx.update(ref, { reserved: FieldValue.increment(lines[index].qty) }))
    zoneRefs.forEach((ref) => tx.update(ref, { reserved: FieldValue.increment(zoneDemand.get(ref.id)!) }))
    tx.create(orderRef, {
      userId: uid,
      eventId,
      organizerId: event.organizerId,
      items: orderItems,
      total,
      paymentMethod: null,
      paymentRef: null,
      status: 'paiement_en_attente',
      expiresAt,
      createdAt: FieldValue.serverTimestamp(),
    })
    return { orderId: orderRef.id, total, expiresAt: expiresAt.toDate().toISOString() }
  })
  return result
})

export const expireOrders = onSchedule('every 15 minutes', () => expirePendingOrders(db))

export { submitPaymentRef } from './submitPaymentRef'
export { confirmPayment } from './confirmPayment'
export { rejectPayment } from './rejectPayment'
export { validateTicket } from './validateTicket'
