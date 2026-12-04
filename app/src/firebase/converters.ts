import {
  Timestamp,
  type DocumentData,
  type FirestoreDataConverter,
  type QueryDocumentSnapshot,
  type SnapshotOptions,
} from 'firebase/firestore'
import type {
  AvecIdentifiant,
  Billet,
  Commande,
  DocumentEvenement,
  InstructionPaiement,
  JournalScan,
  LigneCommande,
  ResultatScan,
  TypeBillet,
  UtilisateurApplication,
  Zone,
} from '@/types'

function horodatageVersISO(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  return typeof value === 'string' ? value : ''
}

function entierSecurise(value: unknown, label: string, minimum = 0): number {
  const parsed = typeof value === 'string' && value.trim() ? Number(value) : value
  if (typeof parsed !== 'number' || !Number.isSafeInteger(parsed) || parsed < minimum) {
    throw new Error(`Valeur numérique invalide pour ${label}.`)
  }
  return parsed
}

function statutScan(value: unknown): ResultatScan {
  if (value === 'ok' || value === 'valide') return 'valide'
  if (value === 'already_used' || value === 'déjà_utilisé') return 'déjà_utilisé'
  if (value === 'wrong_event' || value === 'événement_incorrect') return 'événement_incorrect'
  if (value === 'wrong_zone' || value === 'mauvaise_zone') return 'mauvaise_zone'
  return 'invalide'
}

function makeConverter<T extends object>(
  convertir: (data: DocumentData) => T,
): FirestoreDataConverter<AvecIdentifiant<T>> {
  return {
    toFirestore(model) {
      const { id: _id, ...donnees } = model
      return donnees as DocumentData
    },
    fromFirestore(
      snapshot: QueryDocumentSnapshot,
      options: SnapshotOptions,
    ) {
      return {
        id: snapshot.id,
        ...convertir(snapshot.data(options)),
      }
    },
  }
}

export const userConverter = makeConverter<UtilisateurApplication>((data) => ({
  nomAffiche: String(data.nomAffiche ?? data.displayName ?? ''),
  adresseCourriel: String(data.adresseCourriel ?? data.email ?? ''),
  telephone: String(data.telephone ?? data.phone ?? ''),
  roleDemande: data.roleDemande === 'organisateur' || data.roleDemande === 'organizer'
    ? 'organisateur'
    : 'participant',
  creeLe: horodatageVersISO(data.creeLe ?? data.createdAt),
}))

export const eventConverter = makeConverter<DocumentEvenement>((data) => ({
  organisateurId: String(data.organisateurId ?? data.organizerId ?? ''),
  titre: String(data.titre ?? data.title ?? ''),
  genre: String(data.genre ?? ''),
  description: String(data.description ?? ''),
  urlAffiche: String(data.urlAffiche ?? data.posterUrl ?? ''),
  lieu: {
    nom: String(data.lieu?.nom ?? data.venue?.name ?? ''),
    ville: String(data.lieu?.ville ?? data.venue?.city ?? ''),
  },
  ouverturePortes: horodatageVersISO(data.ouverturePortes ?? data.doorsAt),
  debut: horodatageVersISO(data.debut ?? data.startsAt),
  statut: data.statut ?? data.status ?? 'publié',
  capacite: Number(data.capacite ?? data.capacity ?? 0),
  creeLe: horodatageVersISO(data.creeLe ?? data.createdAt),
  instructionsPaiement: Array.isArray(data.instructionsPaiement)
    ? data.instructionsPaiement
    : Array.isArray(data.paymentInstructions)
      ? data.paymentInstructions.map((item: DocumentData): InstructionPaiement => ({
          operateur: item.operator,
          numero: String(item.number ?? ''),
          titulaire: String(item.holderName ?? ''),
        }))
      : [],
}))

export const zoneConverter = makeConverter<Zone>((data) => ({
  nom: String(data.nom ?? data.name ?? ''),
  capacite: Number(data.capacite ?? data.capacity ?? 0),
  couleur: String(data.couleur ?? data.color ?? ''),
  ordre: Number(data.ordre ?? data.order ?? 0),
  billetsVendus: Number(data.sold ?? data.billetsVendus ?? 0),
  placesReservees: Number(data.reserved ?? data.placesReservees ?? 0),
}))

export const ticketTypeConverter = makeConverter<TypeBillet>((data) => ({
  nom: String(data.nom ?? data.name ?? ''),
  prix: entierSecurise(data.prix ?? data.price, 'prix du billet'),
  quantite: entierSecurise(data.quantite ?? data.quantity, 'quantité de billets'),
  idZone: String(data.idZone ?? data.zoneId ?? ''),
  debutVente: horodatageVersISO(data.debutVente ?? data.saleStart),
  finVente: horodatageVersISO(data.finVente ?? data.saleEnd),
  limiteParCommande: entierSecurise(data.limiteParCommande ?? data.maxPerOrder, 'limite par commande', 1),
  billetsVendus: entierSecurise(data.sold ?? data.billetsVendus ?? 0, 'billets vendus'),
  placesReservees: entierSecurise(data.reserved ?? data.placesReservees ?? 0, 'places réservées'),
}))

export const orderConverter = makeConverter<Commande>((data) => {
  const lignes: LigneCommande[] = Array.isArray(data.lignes)
    ? data.lignes
    : Array.isArray(data.items)
      ? data.items.map((item: DocumentData) => ({
          idTypeBillet: String(item.typeId ?? ''),
          idZone: String(item.zoneId ?? ''),
          quantite: Number(item.qty ?? 0),
          prixUnitaire: Number(item.unitPrice ?? 0),
        }))
      : []

  return {
    idUtilisateur: String(data.idUtilisateur ?? data.userId ?? ''),
    idEvenement: String(data.idEvenement ?? data.eventId ?? ''),
    idOrganisateur: String(data.idOrganisateur ?? data.organizerId ?? ''),
    lignes,
    montantTotal: Number(data.montantTotal ?? data.total ?? 0),
    modePaiement: data.modePaiement ?? data.paymentMethod ?? null,
    referencePaiement: data.referencePaiement ?? data.paymentRef ?? null,
    statut: data.statut ?? data.status ?? 'paiement_en_attente',
    motifRejet: data.motifRejet ?? data.rejectionReason ?? data.rejectReason,
    expireLe: horodatageVersISO(data.expireLe ?? data.expiresAt),
    creeLe: horodatageVersISO(data.creeLe ?? data.createdAt),
  }
})

export const ticketConverter = makeConverter<Billet>((data) => ({
  idCommande: String(data.idCommande ?? data.orderId ?? ''),
  idEvenement: String(data.idEvenement ?? data.eventId ?? ''),
  idProprietaire: String(data.idProprietaire ?? data.ownerId ?? ''),
  idTypeBillet: String(data.idTypeBillet ?? data.typeId ?? ''),
  idZone: String(data.idZone ?? data.zoneId ?? ''),
  nomZone: String(data.nomZone ?? data.zoneName ?? ''),
  jetonQR: String(data.jetonQR ?? data.qrToken ?? ''),
  statut: data.statut ?? data.status ?? 'valide',
  titreEvenement: data.titreEvenement ?? data.eventTitle,
  debutEvenement: horodatageVersISO(data.debutEvenement ?? data.eventStartsAt),
  nomTypeBillet: data.nomTypeBillet ?? data.ticketTypeName,
  utiliseLe: horodatageVersISO(data.utiliseLe ?? data.usedAt),
  utilisePar: data.utilisePar ?? data.usedBy,
}))

export const scanLogConverter = makeConverter<JournalScan>((data) => ({
  idBillet: String(data.idBillet ?? data.ticketId ?? ''),
  scannePar: String(data.scannePar ?? data.scannedBy ?? ''),
  idZone: String(data.idZone ?? data.zoneId ?? ''),
  resultat: statutScan(data.resultat ?? data.result),
  date: horodatageVersISO(data.date ?? data.at),
}))
