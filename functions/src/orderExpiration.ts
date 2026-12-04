import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore'

const PENDING_STATUSES = ['paiement_en_attente', 'validation_en_attente'] as const

export async function expirePendingOrders(db: Firestore): Promise<void> {
  const now = Timestamp.now()
  for (const status of PENDING_STATUSES) {
    let cursor: FirebaseFirestore.QueryDocumentSnapshot | undefined
    while (true) {
      let query = db.collection('orders').where('status', '==', status).where('expiresAt', '<=', now)
        .orderBy('expiresAt').limit(100)
      if (cursor) query = query.startAfter(cursor)
      const page = await query.get()
      if (page.empty) break
      for (const candidate of page.docs) {
        await db.runTransaction(async (tx) => {
          const orderSnap = await tx.get(candidate.ref)
          if (!orderSnap.exists) return
          const order = orderSnap.data()!
          if (!PENDING_STATUSES.includes(order.status) || order.expiresAt.toMillis() > Date.now()) return
          const eventRef = db.collection('events').doc(order.eventId)
          const typeRefs: FirebaseFirestore.DocumentReference[] = order.items.map(
            (line: { typeId: string }) => eventRef.collection('ticketTypes').doc(line.typeId),
          )
          const zoneQty = new Map<string, number>()
          for (const line of order.items as Array<{ typeId: string; zoneId: string; qty: number }>) {
            zoneQty.set(line.zoneId, (zoneQty.get(line.zoneId) ?? 0) + line.qty)
          }
          const zoneRefs: FirebaseFirestore.DocumentReference[] = [...zoneQty.keys()]
            .map((id) => eventRef.collection('zones').doc(id))
          const stock = await Promise.all([...typeRefs, ...zoneRefs].map((ref) => tx.get(ref)))
          stock.forEach((snap, index) => {
            const ref = index < typeRefs.length ? typeRefs[index] : zoneRefs[index - typeRefs.length]
            const amount = index < typeRefs.length
              ? (order.items as Array<{ qty: number }>)[index].qty
              : zoneQty.get(ref.id)!
            if (!snap.exists || !Number.isSafeInteger(snap.get('reserved')) || snap.get('reserved') < amount) {
              throw new Error(`Stock réservé incohérent pour ${ref.path}; la commande ${candidate.id} n’a pas été expirée.`)
            }
          })
          stock.forEach((snap, index) => {
            const ref = index < typeRefs.length ? typeRefs[index] : zoneRefs[index - typeRefs.length]
            const amount = index < typeRefs.length
              ? (order.items as Array<{ qty: number }>)[index].qty
              : zoneQty.get(ref.id)!
            tx.update(ref, { reserved: FieldValue.increment(-amount) })
          })
          tx.update(candidate.ref, { status: 'expirée', expiredAt: FieldValue.serverTimestamp() })
        })
      }
      cursor = page.docs.at(-1)
      if (page.size < 100) break
    }
  }
}
