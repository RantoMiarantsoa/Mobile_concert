import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  Timestamp,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import { eventConverter, ticketTypeConverter, zoneConverter } from '@/firebase/converters'
import type { AvecIdentifiant, DocumentEvenement, TypeBillet, Zone } from '@/types'

const PAGE_SIZE = 20

export interface CatalogPage {
  events: Array<AvecIdentifiant<DocumentEvenement>>
  cursor: QueryDocumentSnapshot<DocumentEvenement> | null
  hasMore: boolean
}

export async function getPublishedEvents(cursor: QueryDocumentSnapshot<DocumentEvenement> | null = null): Promise<CatalogPage> {
  const events = collection(db, 'events').withConverter(eventConverter)
  const constraints = [
    where('status', '==', 'publié'),
    where('startsAt', '>=', Timestamp.now()),
    orderBy('startsAt', 'asc'),
    ...(cursor ? [startAfter(cursor)] : []),
    limit(PAGE_SIZE + 1),
  ]
  const snapshot = await getDocs(query(events, ...constraints))
  const page = snapshot.docs.slice(0, PAGE_SIZE)
  return {
    events: page.map((doc) => doc.data()),
    cursor: page.at(-1) ?? cursor,
    hasMore: snapshot.docs.length > PAGE_SIZE,
  }
}

export async function getEventInventory(eventId: string): Promise<{
  zones: Array<AvecIdentifiant<Zone>>
  ticketTypes: Array<AvecIdentifiant<TypeBillet>>
}> {
  const eventRef = doc(db, 'events', eventId)
  const [zones, ticketTypes] = await Promise.all([
    getDocs(collection(eventRef, 'zones').withConverter(zoneConverter)),
    getDocs(collection(eventRef, 'ticketTypes').withConverter(ticketTypeConverter)),
  ])
  return {
    zones: zones.docs
      .map((document) => document.data())
      .sort((a, b) => a.ordre - b.ordre),
    ticketTypes: ticketTypes.docs
      .map((document) => document.data())
      .sort((a, b) => a.debutVente.localeCompare(b.debutVente)),
  }
}
