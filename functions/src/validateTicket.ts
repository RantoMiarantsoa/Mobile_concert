import { FieldValue } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { QR_HMAC_SECRET, verifyQrToken } from './shared/qr'
import { db } from './shared/admin'

interface ValidateTicketInput {
  eventId: string
  qrToken: string
  scannedZoneId?: string
}

type ScanResult = 'ok' | 'already_used' | 'invalid' | 'wrong_event' | 'wrong_zone'

export const validateTicket = onCall({ secrets: [QR_HMAC_SECRET] }, async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Connecte-toi pour scanner un billet.')
  const { eventId, qrToken, scannedZoneId } = (request.data ?? {}) as ValidateTicketInput
  if (typeof eventId !== 'string' || !eventId.trim() || typeof qrToken !== 'string' || qrToken.length > 512
    || (scannedZoneId !== undefined && (typeof scannedZoneId !== 'string' || scannedZoneId.length > 128))) {
    throw new HttpsError('invalid-argument', 'Données du scan invalides.')
  }
  const secret = QR_HMAC_SECRET.value()
  if (secret.length < 32) throw new HttpsError('failed-precondition', 'QR_HMAC_SECRET doit contenir au moins 32 caractères.')
  const parsed = verifyQrToken(qrToken, secret)
  const eventRef = db.collection('events').doc(eventId)
  const logRef = eventRef.collection('scanLogs').doc()
  const ticketRef = parsed ? db.collection('tickets').doc(parsed.ticketId) : null

  return db.runTransaction(async (tx) => {
    const eventSnap = await tx.get(eventRef)
    if (!eventSnap.exists) throw new HttpsError('not-found', 'Concert introuvable.')
    const event = eventSnap.data()!
    if (event.organizerId !== uid && event.team?.[uid] !== 'scanner') {
      throw new HttpsError('permission-denied', 'Tu n’es pas affecté au contrôle de ce concert.')
    }

    const ticketSnap = ticketRef ? await tx.get(ticketRef) : null
    const ticket = ticketSnap?.exists ? ticketSnap.data()! : null
    let result: ScanResult = 'invalid'
    let usedAt: string | undefined

    if (parsed?.valid && ticket) {
      if (ticket.eventId !== eventId) result = 'wrong_event'
      else if (ticket.status === 'utilisé') {
        result = 'already_used'
        usedAt = ticket.usedAt?.toDate().toISOString()
      } else if (ticket.status !== 'valide') result = 'invalid'
      else if (scannedZoneId && ticket.zoneId !== scannedZoneId) result = 'wrong_zone'
      else result = 'ok'
    }

    if (result === 'ok' && ticketRef) {
      tx.update(ticketRef, { status: 'utilisé', usedAt: FieldValue.serverTimestamp(), usedBy: uid })
      tx.update(eventRef, { totalCheckedIn: FieldValue.increment(1) })
    }
    tx.create(logRef, {
      ticketId: parsed?.ticketId ?? 'unknown',
      scannedBy: uid,
      zoneId: scannedZoneId ?? ticket?.zoneId ?? '',
      result,
      at: FieldValue.serverTimestamp(),
    })
    return { result, ...(usedAt ? { usedAt } : {}), ...(result === 'wrong_zone' ? { expectedZoneId: ticket?.zoneId } : {}) }
  })
})
