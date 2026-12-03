import type {
  DocumentData,
  FirestoreDataConverter,
  QueryDocumentSnapshot,
  SnapshotOptions,
} from 'firebase/firestore'
import type {
  AvecIdentifiant,
  Billet,
  Commande,
  DocumentEvenement,
  JournalScan,
  TypeBillet,
  UtilisateurApplication,
  Zone,
} from '@/types'

function makeConverter<T extends object>(): FirestoreDataConverter<AvecIdentifiant<T>> {
  return {
    // Écriture : on retire l'id, il n'est pas stocké dans le document
    toFirestore(model) {
      const { id: _id, ...donnees } = model
      return donnees as DocumentData
    },
    // Lecture : on ajoute l'id du document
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