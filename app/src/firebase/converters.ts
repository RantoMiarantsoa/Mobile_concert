import type {
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
  DocumentData,
} from 'firebase/firestore'
import type {
  UtilisateurApplication,
  DocumentEvenement,
  Zone,
  TypeBillet,
  Commande,
  Billet,
  JournalScan,
  AvecIdentifiant,
} from '@/types'

// Convertisseur générique : ajoute `id` à la lecture, le retire à l'écriture.
function makeConverter<T extends object>(): FirestoreDataConverter<AvecIdentifiant<T>> {
  return {
    toFirestore(model) {
      const { id: _id, ...data } = model as AvecIdentifiant<T>
      return data as DocumentData
    },
    fromFirestore(snap: QueryDocumentSnapshot, options: SnapshotOptions) {
      return { id: snap.id, ...(snap.data(options) as T) }
    },
  }
}

export const userConverter = makeConverter<UtilisateurApplication>()
export const eventConverter = makeConverter<DocumentEvenement>()
export const zoneConverter = makeConverter<Zone>()
export const ticketTypeConverter = makeConverter<TypeBillet>()
export const orderConverter = makeConverter<Commande>()
export const ticketConverter = makeConverter<Billet>()
export const scanLogConverter = makeConverter<JournalScan>()
