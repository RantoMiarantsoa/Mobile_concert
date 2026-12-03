import { randomUUID } from 'node:crypto'
import { FieldValue, type DocumentReference } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { QR_HMAC_SECRET, qrTokenFor } from './shared/qr'
import { db } from './shared/admin'

interface ConfirmPaymentInput { orderId: string }
const MAX_TICKETS_PER_ORDER = 50

function canManage(event: FirebaseFirestore.DocumentData, uid: string): boolean {
  return event.organizerId === uid || event.team?.[uid] === 'manager'
}

export const confirmPayment = onCall({ secrets: [QR_HMAC_SECRET] }, async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Connecte-toi pour valider le paiement.')
  const orderId = (request.data as ConfirmPaymentInput | undefined)?.orderId
  if (typeof orderId !== 'string' || !orderId.trim()) throw new HttpsError('invalid-argument', 'Identifiant de commande invalide.')

  const orderRef = db.collection('orders').doc(orderId)
  const preflight = await orderRef.get()
  if (!preflight.exists) throw new HttpsError('not-found', 'Commande introuvable.')
  const initialItems = preflight.data()!.items as Array<{ typeId: string; zoneId: string; qty: number }>
  const totalQty = initialItems.reduce((sum, item) => sum + item.qty, 0)
  if (!Number.isSafeInteger(totalQty) || totalQty < 1 || totalQty > MAX_TICKETS_PER_ORDER) {
    throw new HttpsError('failed-precondition', `Une commande doit contenir entre 1 et ${MAX_TICKETS_PER_ORDER} billets.`)
  }
  const ticketRefs = Array.from({ length: totalQty }, () => db.collection('tickets').doc(randomUUID()))
  const secret = QR_HMAC_SECRET.value()
  if (secret.length < 32) throw new HttpsError('failed-precondition', 'QR_HMAC_SECRET doit contenir au moins 32 caractères.')

  return db.runTransaction(async (tx) => {
    const eventRef = db.collection('events').doc(preflight.data()!.eventId)
    const [orderSnap, eventSnap] = await Promise.all([tx.get(orderRef), tx.get(eventRef)])
    if (!orderSnap.exists || !eventSnap.exists) throw new HttpsError('not-found', 'Commande ou concert introuvable.')
    const order = orderSnap.data()!
    const event = eventSnap.data()!
    if (!canManage(event, uid)) throw new HttpsError('permission-denied', 'Tu ne peux pas valider ce concert.')

    const existingTickets = await tx.get(db.collection('tickets').where('orderId', '==', orderId))
    if (order.status === 'payée') {
      return { orderId, status: 'payée' as const, ticketIds: existingTickets.docs.map((ticket) => ticket.id).sort() }
    }
    if (order.status !== 'validation_en_attente' || !order.paymentRef) {
      throw new HttpsError('failed-precondition', 'Cette commande n’attend pas une validation de paiement.')
    }
    if (order.expiresAt.toMillis() <= Date.now()) throw new HttpsError('deadline-exceeded', 'La commande a expiré.')
    if (order.items.length > MAX_TICKETS_PER_ORDER || order.items.reduce((sum: number, item: { qty: number }) => sum + item.qty, 0) !== ticketRefs.length) {
      throw new HttpsError('failed-precondition', 'Le contenu de la commande a changé; réessaie.')
    }

    const zoneQty = new Map<string, number>()
    for (const item of order.items as Array<{ typeId: string; zoneId: string; qty: number; unitPrice: number }>) {
      zoneQty.set(item.zoneId, (zoneQty.get(item.zoneId) ?? 0) + item.qty)
    }
    const typeRefs: DocumentReference[] = order.items.map((item: { typeId: string }) => eventRef.collection('ticketTypes').doc(item.typeId))
    const zoneRefs: DocumentReference[] = [...zoneQty.keys()].map((id) => eventRef.collection('zones').doc(id))
    const stock = await Promise.all([...typeRefs, ...zoneRefs].map((ref) => tx.get(ref)))
    const types = new Map(stock.slice(0, typeRefs.length).map((snap) => [snap.id, snap.data()!]))
    const zones = new Map(stock.slice(typeRefs.length).map((snap) => [snap.id, snap.data()!]))

    let ticketIndex = 0
    for (const item of order.items as Array<{ typeId: string; zoneId: string; qty: number; unitPrice: number }>) {
      const type = types.get(item.typeId)
      const zone = zones.get(item.zoneId)
      if (!type || !zone || type.zoneId !== item.zoneId || type.reserved < item.qty || zone.reserved < item.qty) {
        throw new HttpsError('failed-precondition', 'Les réservations de stock ne correspondent plus à cette commande.')
      }
      for (let i = 0; i < item.qty; i++) {
        const ticketRef = ticketRefs[ticketIndex++]
        tx.create(ticketRef, {
          orderId,
          eventId: order.eventId,
          eventTitle: event.title,
          eventStartsAt: event.startsAt,
          ownerId: order.userId,
          typeId: item.typeId,
          ticketTypeName: type.name,
          zoneId: item.zoneId,
          zoneName: zone.name,
          qrToken: qrTokenFor(ticketRef.id, secret),
          status: 'valide',
          issuedAt: FieldValue.serverTimestamp(),
        })
      }
      tx.update(typeRefs.find((ref) => ref.id === item.typeId)!, {
        reserved: FieldValue.increment(-item.qty),
        sold: FieldValue.increment(item.qty),
      })
    }
    for (const [zoneId, qty] of zoneQty) {
      const ref = zoneRefs.find((zoneRef) => zoneRef.id === zoneId)!
      if (zones.get(zoneId)!.reserved < qty) throw new HttpsError('failed-precondition', 'Le stock de la zone est incohérent.')
      tx.update(ref, { reserved: FieldValue.increment(-qty), sold: FieldValue.increment(qty) })
    }
    tx.update(eventRef, { totalIssued: FieldValue.increment(totalQty) })
    tx.update(orderRef, { status: 'payée', paidAt: FieldValue.serverTimestamp() })
    return { orderId, status: 'payée' as const, ticketIds: ticketRefs.map((ref) => ref.id).sort() }
  })
})
