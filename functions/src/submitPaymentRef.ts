import { createHash } from 'node:crypto'
import { Timestamp, FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { db } from './shared/admin'

const METHODS = ['mvola', 'orange', 'airtel'] as const
type PaymentMethod = (typeof METHODS)[number]

interface SubmitPaymentRefInput {
  orderId: string
  paymentMethod: PaymentMethod
  paymentRef: string
}

export const submitPaymentRef = onCall<SubmitPaymentRefInput>(async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Connecte-toi avant de déclarer un paiement.')
  const { orderId, paymentMethod, paymentRef } = request.data ?? {}
  if (typeof orderId !== 'string' || !orderId.trim()
    || !METHODS.includes(paymentMethod)
    || typeof paymentRef !== 'string' || paymentRef.trim().length < 3 || paymentRef.length > 120) {
    throw new HttpsError('invalid-argument', 'Commande, opérateur ou référence invalide.')
  }

  const normalizedRef = paymentRef.trim().replace(/\s+/g, '').toUpperCase()
  const refHash = createHash('sha256').update(`${paymentMethod}:${normalizedRef}`).digest('hex')
  const orderRef = db.collection('orders').doc(orderId)
  const paymentRefDoc = db.collection('paymentRefs').doc(refHash)

  return db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef)
    if (!orderSnap.exists) throw new HttpsError('not-found', 'Commande introuvable.')
    const order = orderSnap.data()!
    if (order.userId !== uid) throw new HttpsError('permission-denied', 'Cette commande ne t’appartient pas.')
    const eventSnap = await tx.get(db.collection('events').doc(order.eventId))
    if (!eventSnap.exists) throw new HttpsError('not-found', 'Concert introuvable.')
    const offeredMethods = (eventSnap.data()!.paymentInstructions ?? []).map((instruction: { operator: string }) => instruction.operator)
    if (!offeredMethods.includes(paymentMethod)) throw new HttpsError('failed-precondition', 'Cet opérateur n’est pas proposé pour le concert.')
    if (order.status === 'validation_en_attente'
      && order.paymentMethod === paymentMethod
      && order.paymentRef === normalizedRef) {
      return { orderId, status: 'validation_en_attente' as const }
    }
    if (order.status !== 'paiement_en_attente' || order.expiresAt.toMillis() <= Date.now()) {
      throw new HttpsError('failed-precondition', 'Cette commande n’accepte plus de paiement.')
    }

    const refSnap = await tx.get(paymentRefDoc)
    if (refSnap.exists) throw new HttpsError('already-exists', 'Cette référence de paiement a déjà été utilisée.')
    tx.create(paymentRefDoc, {
      orderId,
      eventId: order.eventId,
      userId: uid,
      paymentMethod,
      normalizedRef,
      createdAt: FieldValue.serverTimestamp(),
    })
    tx.update(orderRef, {
      paymentMethod,
      paymentRef: normalizedRef,
      status: 'validation_en_attente',
      paymentSubmittedAt: Timestamp.now(),
    })
    return { orderId, status: 'validation_en_attente' as const }
  })
})
