
import { db,auth } from '@/firebase/config';
import { AvecIdentifiant, DocumentEvenement, TypeBillet, Zone } from '@/types';
import { User } from 'firebase/auth';
import { collection,  doc, FirestoreDataConverter, getDoc, getDocs, query, Timestamp, where, writeBatch } from 'firebase/firestore';
import { updateDoc } from 'firebase/firestore'
import { eventConverter } from '@/firebase/converters'
import { envoyerImage } from '@/services/cloudinary'

export async function getAll<T extends object>(
  collectionName: string,
  converter: FirestoreDataConverter<AvecIdentifiant<T>>
): Promise<AvecIdentifiant<T>[]> {

  const col = collection(db, collectionName).withConverter(converter)

  const snapshot = await getDocs(col)

  return snapshot.docs.map(doc => doc.data())
}

async function verifierOrganisateur(): Promise<User> {
  const utilisateur = auth.currentUser

  if (!utilisateur) {
    throw new Error('Connectez-vous avant de créer un concert.')
  }

  const profil = await getDoc(doc(db, 'users', utilisateur.uid))

  if (profil.data()?.roleDemande !== 'organisateur') {
    throw new Error(
      'La création est réservée aux comptes inscrits comme organisateur.',
    )
  }

  return utilisateur
}
function validerDatesConcert(evenement: DocumentEvenement): void {
  const dateOuverture = new Date(evenement.ouverturePortes)
  const dateDebut = new Date(evenement.debut)

  if (
    Number.isNaN(dateOuverture.getTime()) ||
    Number.isNaN(dateDebut.getTime())
  ) {
    throw new Error('Les dates du concert sont invalides.')
  }

  if (dateOuverture > dateDebut) {
    throw new Error(
      'L’ouverture des portes doit avoir lieu avant le début du concert.',
    )
  }
}
function validerZones(
  zones: Record<string, Zone>,
): Map<string, number> {
  const entreesZones = Object.entries(zones)

  if (entreesZones.length === 0) {
    throw new Error('Ajoutez au moins une zone au concert.')
  }

  const capacites = new Map<string, number>()

  for (const [idZone, zone] of entreesZones) {
    if (!idZone || idZone.includes('/')) {
      throw new Error(
        'Chaque zone doit avoir un identifiant Firestore valide.',
      )
    }

    if (!zone.nom.trim()) {
      throw new Error('Le nom de chaque zone est obligatoire.')
    }

    if (!Number.isInteger(zone.capacite) || zone.capacite <= 0) {
      throw new Error(
        `La capacité de la zone « ${zone.nom} » doit être positive.`,
      )
    }

    capacites.set(idZone, zone.capacite)
  }

  return capacites
}

function validerTypesBillets(
  typesBillet: TypeBillet[],
  capacites: Map<string, number>,
): void {
  if (typesBillet.length === 0) {
    throw new Error('Ajoutez au moins un type de billet.')
  }

  const quantitesParZone = new Map<string, number>()

  for (const type of typesBillet) {
    const capaciteZone = capacites.get(type.idZone)

    if (capaciteZone === undefined) {
      throw new Error(
        `Le type de billet « ${type.nom} » doit être lié à une zone existante.`,
      )
    }

    if (!type.nom.trim()) {
      throw new Error('Le nom de chaque type de billet est obligatoire.')
    }

    if (!Number.isFinite(Number(type.prix)) || Number(type.prix) < 0) {
      throw new Error(`Le prix du billet « ${type.nom} » est invalide.`)
    }

    if (!Number.isInteger(type.quantite) || type.quantite <= 0) {
      throw new Error(
        `La quantité du billet « ${type.nom} » doit être positive.`,
      )
    }

    if (
      !Number.isInteger(type.limiteParCommande) ||
      type.limiteParCommande <= 0
    ) {
      throw new Error(
        `La limite par commande du billet « ${type.nom} » doit être positive.`,
      )
    }

    const debutVente = new Date(type.debutVente)
    const finVente = new Date(type.finVente)

    if (
      Number.isNaN(debutVente.getTime()) ||
      Number.isNaN(finVente.getTime()) ||
      debutVente > finVente
    ) {
      throw new Error(
        `La période de vente du billet « ${type.nom} » est invalide.`,
      )
    }

    const nouvelleQuantite =
      (quantitesParZone.get(type.idZone) ?? 0) + type.quantite

    if (nouvelleQuantite > capaciteZone) {
      throw new Error(
        'La quantité totale des billets dépasse la capacité de la zone liée.',
      )
    }

    quantitesParZone.set(type.idZone, nouvelleQuantite)
  }
}

function calculerCapaciteTotale(zones: Record<string, Zone>): number {
  return Object.values(zones).reduce(
    (total, zone) => total + zone.capacite,
    0,
  )
}

async function enregistrerConcert(
  evenement: DocumentEvenement,
  zones: Record<string, Zone>,
  typesBillet: TypeBillet[],
  utilisateur: User,
): Promise<string> {
  const evenementRef = doc(collection(db, 'events'))

  const documentEvenement: DocumentEvenement = {
    ...evenement,
    organisateurId: utilisateur.uid,
    capacite: calculerCapaciteTotale(zones),
    creeLe: new Date().toISOString(),
  }

  const lot = writeBatch(db)

  lot.set(evenementRef, {
    ...documentEvenement,
    organizerId: documentEvenement.organisateurId,
    title: documentEvenement.titre,
    posterUrl: documentEvenement.urlAffiche,
    venue: {
      name: documentEvenement.lieu.nom,
      city: documentEvenement.lieu.ville,
    },
    doorsAt: Timestamp.fromDate(new Date(documentEvenement.ouverturePortes)),
    startsAt: Timestamp.fromDate(new Date(documentEvenement.debut)),
    status: documentEvenement.statut,
    capacity: documentEvenement.capacite,
    paymentInstructions: [],
    totalIssued: 0,
    totalCheckedIn: 0,
  })

  for (const [idZone, zone] of Object.entries(zones)) {
    lot.set(
      doc(db, 'events', evenementRef.id, 'zones', idZone),
      {
        ...zone,
        billetsVendus: 0,
        placesReservees: 0,
        name: zone.nom,
        capacity: zone.capacite,
        color: zone.couleur,
        order: zone.ordre,
        sold: 0,
        reserved: 0,
      },
    )
  }

  for (const type of typesBillet) {
    const typeRef = doc(
      collection(db, 'events', evenementRef.id, 'ticketTypes'),
    )

    lot.set(typeRef, {
      ...type,
      billetsVendus: 0,
      placesReservees: 0,
      name: type.nom,
      price: Number(type.prix),
      quantity: type.quantite,
      zoneId: type.idZone,
      saleStart: Timestamp.fromDate(new Date(type.debutVente)),
      saleEnd: Timestamp.fromDate(new Date(type.finVente)),
      maxPerOrder: type.limiteParCommande,
      sold: 0,
      reserved: 0,
    })
  }

  await lot.commit()

  return evenementRef.id
}

export async function creerConcert(
  evenement: DocumentEvenement,
  zones: Record<string, Zone>,
  typesBillet: TypeBillet[],
): Promise<string> {
  const utilisateur = await verifierOrganisateur()
  validerDatesConcert(evenement)
  const capacites = validerZones(zones)
  validerTypesBillets(typesBillet, capacites)

  return enregistrerConcert(evenement, zones, typesBillet, utilisateur)
}

export async function ajouterAfficheConcert(
  identifiantConcert: string,
  fichier: File,
): Promise<string> {
  const utilisateur = await verifierOrganisateur()
  const evenementRef = doc(db, 'events', identifiantConcert)
  const evenement = await getDoc(evenementRef)

  if (!evenement.exists() || evenement.data().organisateurId !== utilisateur.uid) {
    throw new Error('Concert introuvable ou accès refusé pour son affiche.')
  }

  const urlAffiche = await envoyerImage(fichier)
  await updateDoc(evenementRef, { urlAffiche, posterUrl: urlAffiche })
  return urlAffiche
}

export async function getConcertByOrga(): Promise<AvecIdentifiant<DocumentEvenement>[]> {
  const utilisateur = await verifierOrganisateur()

  const evenements = collection(db, 'events').withConverter(eventConverter)
  const documents = await getDocs(
  query(evenements, where('organisateurId', '==', utilisateur.uid))
)
  const concerts = new Map<string, AvecIdentifiant<DocumentEvenement>>()

  for (const document of [...documents.docs]) {
    concerts.set(document.id, document.data())
  }

  return [...concerts.values()]
}


