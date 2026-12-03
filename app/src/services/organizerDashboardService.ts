import { collection, doc, getDoc, getDocs } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { ticketTypeConverter } from '@/firebase/converters'
import type { TypeBillet } from '@/types'

export interface TypeBilletDashboard {
  id: string
  nom: string
  vendus: number
  revenus: number
}

export interface TableauDeBordConcert {
  billetsVendus: number
  revenus: number
  entrees: number
  types: TypeBilletDashboard[]
}

export async function chargerTableauDeBordConcert(
  eventId: string,
): Promise<TableauDeBordConcert> {
  const eventRef = doc(db, 'events', eventId)
  const [eventSnapshot, ticketSnapshot] = await Promise.all([
    getDoc(eventRef),
    getDocs(collection(eventRef, 'ticketTypes').withConverter(ticketTypeConverter)),
  ])
  if (!eventSnapshot.exists()) throw new Error('Concert introuvable.')

  const types = ticketSnapshot.docs.map((snapshot) => {
    const type: TypeBillet & { id?: string; billetsVendus?: number } = snapshot.data()
    const vendus = type.billetsVendus ?? 0
    const revenus = Number(type.prix) * vendus
    return {
      id: type.id ?? snapshot.id,
      nom: type.nom,
      vendus,
      revenus,
    }
  })

  return {
    billetsVendus: types.reduce((total, type) => total + type.vendus, 0),
    revenus: types.reduce((total, type) => total + type.revenus, 0),
    entrees: Number(eventSnapshot.data().totalCheckedIn ?? 0),
    types,
  }
}
