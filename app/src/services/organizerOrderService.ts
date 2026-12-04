import { httpsCallable } from 'firebase/functions'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db, functions } from '@/firebase/config'
import { orderConverter } from '@/firebase/converters'
import type { AvecIdentifiant, Commande } from '@/types'

export async function getOrdersForOrganizerEvent(
  eventId: string,
): Promise<Array<AvecIdentifiant<Commande>>> {
  const orders = collection(db, 'orders').withConverter(orderConverter)
  const snapshot = await getDocs(query(orders, where('eventId', '==', eventId)))
  return snapshot.docs
    .map((document) => document.data())
    .sort((left, right) => right.creeLe.localeCompare(left.creeLe))
}

export async function confirmOrganizerOrder(orderId: string): Promise<void> {
  const call = httpsCallable<{ orderId: string }, unknown>(
    functions,
    'confirmPayment',
  )
  await call({ orderId })
}

export async function rejectOrganizerOrder(
  orderId: string,
  reason: string,
): Promise<void> {
  const call = httpsCallable<{ orderId: string; reason: string }, unknown>(
    functions,
    'rejectPayment',
  )
  await call({ orderId, reason })
}
