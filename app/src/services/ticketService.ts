import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from 'firebase/firestore'
import { auth, db } from '@/firebase/config'
import { scanLogConverter, ticketConverter } from '@/firebase/converters'
import type { AvecIdentifiant, Billet, JournalScan } from '@/types'

export async function getMyTickets(): Promise<Array<AvecIdentifiant<Billet>>> {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Connecte-toi pour voir tes billets.')
  const tickets = collection(db, 'tickets').withConverter(ticketConverter)
  const snapshot = await getDocs(query(tickets, where('ownerId', '==', uid), orderBy('issuedAt', 'desc'), limit(100)))
  return snapshot.docs.map((ticket) => ticket.data())
}

export async function getMyTicket(ticketId: string): Promise<AvecIdentifiant<Billet> | null> {
  const snapshot = await getDoc(doc(db, 'tickets', ticketId).withConverter(ticketConverter))
  return snapshot.exists() ? snapshot.data() : null
}

export async function getAssignedScannerEvents(uid: string): Promise<Array<{ id: string; title: string; startsAt?: Date }>> {
  const eventsRef = collection(db, 'events')
  const [assigned, owned] = await Promise.all([
    getDocs(query(eventsRef, where(`team.${uid}`, '==', 'scanner'))),
    getDocs(query(eventsRef, where('organizerId', '==', uid))),
  ])
  const uniqueEvents = new Map([...assigned.docs, ...owned.docs].map((event) => [event.id, event]))
  return [...uniqueEvents.values()].map((event) => ({
    id: event.id,
    title: String(event.data().title ?? event.data().titre ?? event.id),
    startsAt: event.data().startsAt?.toDate?.(),
  })).sort((a, b) => (a.startsAt?.getTime() ?? 0) - (b.startsAt?.getTime() ?? 0))
}

export async function getRecentScanLogs(eventId: string): Promise<Array<AvecIdentifiant<JournalScan>>> {
  const logs = collection(db, 'events', eventId, 'scanLogs').withConverter(scanLogConverter)
  const snapshot = await getDocs(query(logs, orderBy('at', 'desc'), limit(30)))
  return snapshot.docs.map((log) => log.data())
}

export async function getEventCheckinCount(eventId: string): Promise<number> {
  const snapshot = await getDoc(doc(db, 'events', eventId))
  return snapshot.exists() && Number.isSafeInteger(snapshot.data().totalCheckedIn) ? snapshot.data().totalCheckedIn : 0
}
