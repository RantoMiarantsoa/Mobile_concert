import { FieldValue, type DocumentReference } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './shared/admin'

interface RejectPaymentInput { orderId: string; reason: string }

function canManage(event: FirebaseFirestore.DocumentData, uid: string): boolean {
  return event.organizerId === uid || event.team?.[uid] === 'manager'
}

export const rejectPayment = onCall<RejectPaymentInput>(async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Connecte-toi pour rejeter un paiement.')
  const { orderId, reason } = request.data ?? {}
  const rejectReason = typeof reason === 'string' ? reason.trim() : ''
  if (typeof orderId !== 'string' || !orderId.trim() || rejectReason.length < 3 || rejectReason.length > 500) {
    throw new HttpsError('invalid-argument', 'Indique une commande et un motif de rejet (3 à 500 caractères).')
  }
  const orderRef = db.collection('orders').doc(orderId)

  return db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef)
    if (!orderSnap.exists) throw new HttpsError('not-found', 'Commande introuvable.')
    const order = orderSnap.data()!
    const eventRef = db.collection('events').doc(order.eventId)
    const eventSnap = await tx.get(eventRef)
    if (!eventSnap.exists) throw new HttpsError('not-found', 'Concert introuvable.')
    if (!canManage(eventSnap.data()!, uid)) throw new HttpsError('permission-denied', 'Tu ne peux pas traiter ce concert.')
    if (order.status === 'rejetée' || order.status === 'expirée') {
      return { orderId, status: order.status as 'rejetée' | 'expirée' }
    }
    if (order.status === 'payée') throw new HttpsError('failed-precondition', 'Un paiement déjà confirmé ne peut pas être rejeté.')
    if (order.status !== 'validation_en_attente') throw new HttpsError('failed-precondition', 'Cette commande n’attend pas une validation.')

    const zoneQty = new Map<string, number>()
    for (const item of order.items as Array<{ zoneId: string; qty: number }>) {
      zoneQty.set(item.zoneId, (zoneQty.get(item.zoneId) ?? 0) + item.qty)
    }
    const typeRefs: DocumentReference[] = order.items.map((item: { typeId: string }) => eventRef.collection('ticketTypes').doc(item.typeId))
    const zoneRefs: DocumentReference[] = [...zoneQty.keys()].map((id) => eventRef.collection('zones').doc(id))
    const stock = await Promise.all([...typeRefs, ...zoneRefs].map((ref) => tx.get(ref)))
    const types = new Map(stock.slice(0, typeRefs.length).map((snap) => [snap.id, snap.data()!]))
    const zones = new Map(stock.slice(typeRefs.length).map((snap) => [snap.id, snap.data()!]))
    for (const item of order.items as Array<{ typeId: string; zoneId: string; qty: number }>) {
      const type = types.get(item.typeId)
      if (!type || type.reserved < item.qty) throw new HttpsError('failed-precondition', 'Le stock réservé est incohérent.')
      tx.update(typeRefs.find((ref) => ref.id === item.typeId)!, { reserved: FieldValue.increment(-item.qty) })
    }
    for (const [zoneId, qty] of zoneQty) {
      if (!zones.get(zoneId) || zones.get(zoneId)!.reserved < qty) throw new HttpsError('failed-precondition', 'Le stock réservé de la zone est incohérent.')
      tx.update(zoneRefs.find((ref) => ref.id === zoneId)!, { reserved: FieldValue.increment(-qty) })
    }
    tx.update(orderRef, { status: 'rejetée', rejectReason, rejectedAt: FieldValue.serverTimestamp() })
    return { orderId, status: 'rejetée' as const }
  })
})
