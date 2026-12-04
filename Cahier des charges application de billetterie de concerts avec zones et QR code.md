# Cahier des charges : application de billetterie de concerts avec zones et QR code

Version 2.0 · Stack : Vue.js, Ionic (Capacitor), TypeScript, Firebase (Auth, Firestore, Cloud Functions, Cloud Messaging)

## 1. Présentation

L'application permet aux organisateurs de concerts de vendre leurs billets par zones, et aux spectateurs de les acheter par Mobile Money puis d'entrer avec un QR code infalsifiable. Plusieurs organisateurs et plusieurs concerts coexistent sur la même plateforme (place de marché).

### 1.1 Ce que couvre la version 1

- Catalogue de concerts avec filtres (genre, ville, date, prix) et page partageable par lien
- Plusieurs organisateurs, chacun avec ses concerts, son équipe et ses ventes
- Billetterie par zones (Fosse, Gradins, VIP) avec capacité par zone et plusieurs types de billets par zone
- Achat avec transaction anti-survente et paiement manuel par Mobile Money (référence saisie, validation par l'organisateur)
- QR code signé par billet, consultable hors ligne
- Contrôle d'entrée par scan, avec compteur en direct, par zone si besoin
- Notifications push : billet disponible, rappel la veille, changement de lieu ou d'horaire, annulation
- Tableau de bord de l'organisateur

### 1.2 Hors périmètre de la version 1

Places numérotées avec plan de salle, paiement automatique par API, liste d'attente, billets transférables, QR rotatif, remboursements automatisés, programmes multi-scènes de festival, version iOS.

### 1.3 Objectifs mesurables du pilote

- Au moins 1 concert pilote de 100 à 300 personnes, avec 2 zones minimum
- 0 survente et 0 billet accepté deux fois
- Contrôle d'un billet en moins de 3 secondes
- Au moins 70 % des billets du pilote vendus via l'application

## 2. Acteurs et rôles

| Rôle | Portée | Droits principaux |
| --- | --- | --- |
| Visiteur | Global | Consulter les concerts publiés |
| Participant (spectateur) | Global | Acheter, voir ses billets et QR, recevoir des notifications |
| Organisateur | Global, validé par l'admin | Créer des concerts, définir zones et billets, valider les paiements, voir ses ventes |
| Gestionnaire | Par concert | Co-organisateur : modifier le concert, valider les paiements, voir les acheteurs |
| Contrôleur | Par concert, éventuellement par zone | Scanner les billets de ce concert uniquement |
| Administrateur | Global | Valider les organisateurs, modérer, suspendre, statistiques globales |

Le rôle global est porté par les custom claims Firebase Auth. Les rôles de gestionnaire et de contrôleur sont stockés dans le concert (`team`), car ils changent d'un concert à l'autre.

## 3. Parcours utilisateurs

### 3.1 Participant : achat de billets

1. Découvre le concert dans le catalogue ou par un lien partagé sur WhatsApp
2. Choisit la zone, puis le type de billet et la quantité
3. Valide : le stock du type et de la zone est réservé temporairement
4. Reçoit les instructions de paiement (numéro MVola, Orange Money ou Airtel Money, montant, code de commande)
5. Paie hors application et saisit la référence de transaction
6. L'organisateur valide, le participant reçoit une notification
7. Les billets apparaissent dans « Mes billets » avec leur zone et leur QR

### 3.2 Organisateur

1. Crée un compte et demande le statut d'organisateur
2. Après validation, crée un concert : genre, line-up, lieu, date, affiche
3. Définit les zones et leurs capacités, puis les types de billets, prix et dates de vente
4. Renseigne ses numéros Mobile Money et publie
5. Valide les paiements et suit les ventes par zone
6. Ajoute gestionnaires et contrôleurs
7. Le jour J, suit les entrées en direct

### 3.3 Contrôleur

1. Ouvre le concert qui lui est assigné, choisit sa zone et télécharge la liste de secours
2. Scanne chaque QR
3. Obtient vert (valide), orange (déjà utilisé avec l'heure du premier passage, ou mauvaise zone) ou rouge (invalide ou autre concert)
4. Consulte le compteur d'entrées

## 4. Exigences fonctionnelles

Priorités : M = indispensable (MVP), S = souhaitable, C = pourra attendre.

### 4.1 Comptes et organisateurs

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-AUT-01 | Inscription et connexion par email et mot de passe | M |
| F-AUT-02 | Connexion avec Google | M |
| F-AUT-03 | Réinitialisation du mot de passe, profil (nom, téléphone, photo) | M |
| F-AUT-04 | Demande de statut d'organisateur avec justificatif, validée par l'admin via Cloud Function | M |
| F-AUT-05 | Connexion par numéro de téléphone (SMS) | S |
| F-AUT-06 | Profil public d'organisateur (nom, logo, description, événements à venir) | S |

### 4.2 Concerts

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-EVT-01 | Créer, modifier, dupliquer un concert : titre, genre, description, affiche, line-up, lieu, ouverture des portes et heure de début | M |
| F-EVT-02 | Statuts : brouillon, publié, annulé, terminé | M |
| F-EVT-03 | Page publique du concert partageable par lien (WhatsApp, Facebook) | M |
| F-EVT-04 | Capacité totale calculée à partir des capacités des zones | M |
| F-EVT-05 | Équipe : ajouter gestionnaires et contrôleurs par email | M |
| F-EVT-06 | Annulation avec notification à tous les détenteurs | M |
| F-EVT-07 | Report de date avec notification et choix de remboursement par l'organisateur | S |

### 4.3 Billets et tarifs

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-TAR-01 | Plusieurs types de billets par concert : nom (Standard, VIP, Early bird), prix en Ariary, quantité, zone, dates de vente, limite par commande | M |
| F-TAR-02 | Invitations gratuites générées par l'organisateur (artistes, presse, partenaires), comptées dans la capacité de la zone | S |
| F-TAR-03 | Billet nominatif (nom du porteur) en option | C |
| F-TAR-04 | Codes promotionnels (pourcentage ou montant) | C |

### 4.3 bis Zones de salle (placement par zone)

Le placement se fait par zones : chaque zone a sa propre capacité et un billet donne accès à une seule zone, sans siège précis. Les places numérotées sont exclues de la version 1. Tout concert a au moins une zone ; si l'organisateur n'en crée pas, une zone « Général » est créée automatiquement, ce qui garde un modèle unique pour tous les concerts.

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-ZON-01 | Créer plusieurs zones par événement : nom, capacité, couleur, description (ex. Fosse, Gradins, Carré VIP) | M |
| F-ZON-02 | Rattacher chaque type de billet à une zone ; plusieurs types (Early bird, Normal) d'une même zone se partagent sa capacité | M |
| F-ZON-03 | Vérifier la capacité de la zone en plus du stock du type de billet, dans la même transaction | M |
| F-ZON-04 | Afficher par zone : prix, places restantes, état « complet » | M |
| F-ZON-05 | Modifier une zone sans descendre sous le nombre de places déjà vendues ou réservées | M |
| F-ZON-06 | Indiquer la zone sur le billet et dans « Mes billets » | M |
| F-ZON-07 | Schéma de la salle : image téléversée par l'organisateur, zones repérées par couleur | S |
| F-ZON-08 | Contrôle par zone : un contrôleur peut être affecté à une zone ; un billet d'une autre zone s'affiche en orange « mauvaise zone » avec la zone correcte | S |
| F-ZON-09 | Compteur d'entrées par zone | S |

**Règle de disponibilité.** Pour chaque zone, le nombre de places disponibles est le plus petit des deux nombres suivants :

- le stock restant du type de billet : `quantity - sold - reserved`
- la capacité restante de la zone : `capacity - sold - reserved`

La capacité de l'événement est la somme des capacités de ses zones.

**Données ajoutées.**

| Élément | Champs |
| --- | --- |
| `events/{eventId}/zones/{zoneId}` | `name`, `capacity`, `sold`, `reserved`, `color`, `order` |
| `ticketTypes` | ajout de `zoneId` |
| `tickets` | ajout de `zoneId` et `zoneName` |
| `scanLogs` | ajout de `zoneId` scannée et résultat `wrong_zone` |

**Impact sur les Cloud Functions.**

1. `createOrder` et `registerFree` lisent, dans une même transaction, l'événement, chaque type de billet demandé et la zone correspondante. Si plusieurs lignes visent la même zone, leurs quantités sont additionnées avant la vérification.
2. Si un type ou une zone manque de places, toute la commande est refusée avec un message indiquant ce qui reste.
3. En cas de succès, `reserved` augmente sur le type et sur la zone.
4. `confirmPayment` convertit `reserved` en `sold` sur les deux ; `rejectPayment` et `expireOrders` retirent `reserved` sur les deux.
5. `validateTicket` compare la zone du billet avec la zone du contrôleur lorsqu'il en a une.

**Limite à connaître.** Le document d'une zone est modifié à chaque achat, et Firestore supporte environ une écriture par seconde et par document en continu. C'est suffisant pour quelques centaines de places ; au-delà, la zone devra utiliser des compteurs répartis (évolution V2).

**Écrans concernés.**

- Organisateur : « Zones et capacités » (création, modification, couleur, schéma de salle)
- Participant : choix de la zone avec places restantes, puis du type de billet
- Contrôleur : choix de la zone surveillée, compteur par zone

**Critères de recette liés aux zones.**

1. 50 achats simultanés de la dernière place d'une zone : un seul réussit
2. Deux types de billets d'une même zone ne dépassent jamais, ensemble, la capacité de la zone
3. Une zone complète n'empêche pas l'achat dans les autres zones
4. Une commande qui mélange deux zones est refusée en entier si l'une des deux est complète
5. Un billet « Carré VIP » présenté à l'entrée « Fosse » s'affiche en orange avec la bonne zone

### 4.4 Catalogue et découverte

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-CAT-01 | Liste des événements publics à venir, triée par date, paginée (10 à 20 par page) | M |
| F-CAT-02 | Filtres : genre, ville, date, fourchette de prix | M |
| F-CAT-03 | Recherche par titre ou organisateur | S |
| F-CAT-04 | Favoris et rappel d'un événement suivi | S |
| F-CAT-05 | Partage par WhatsApp, Facebook, lien copié | M |

### 4.5 Commande et paiement

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-CMD-01 | Création de commande via Cloud Function avec transaction (vérification du stock et de la capacité) | M |
| F-CMD-02 | Réservation du stock : 2 h pour saisir la référence de paiement, 24 h pour validation, puis expiration automatique | M |
| F-CMD-03 | Instructions de paiement par opérateur (numéro, titulaire) définies par l'organisateur | M |
| F-CMD-04 | Saisie de la référence de transaction, détection des références en doublon | M |
| F-CMD-05 | Validation ou rejet (avec motif) par l'organisateur ou un gestionnaire | M |
| F-CMD-06 | Statuts : en attente de paiement, en attente de validation, payée, rejetée, expirée, remboursée | M |
| F-CMD-07 | Vente sur place : l'organisateur génère un billet payé en espèces | S |
| F-CMD-08 | Paiement automatique par API d'opérateur ou d'agrégateur avec webhook | C |

### 4.6 Billets et génération du QR code

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-BIL-01 | Un billet par place, généré côté serveur à la validation du paiement ou à l'inscription gratuite | M |
| F-BIL-02 | QR code signé : `ticketId.signature` (HMAC-SHA256, secret côté serveur) | M |
| F-BIL-03 | « Mes billets » : liste par événement, statut (valide, utilisé, annulé), QR disponible hors ligne | M |
| F-BIL-04 | QR plein écran avec luminosité augmentée | S |
| F-BIL-05 | Billet en PDF ou image téléchargeable et partageable | S |
| F-BIL-06 | Billet lié à un seul événement, refusé ailleurs | M |
| F-BIL-07 | Transfert de billet à un autre compte | C |

### 4.7 Contrôle d'entrée

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-CTL-01 | Scan par caméra | M |
| F-CTL-02 | Validation serveur dans une transaction : signature, événement, statut, puis passage à « utilisé » | M |
| F-CTL-03 | Résultat vert, orange, rouge avec retour sonore | M |
| F-CTL-04 | Compteur d'entrées en direct | M |
| F-CTL-05 | Recherche manuelle par nom ou code de commande | S |
| F-CTL-06 | Mode secours hors ligne : liste téléchargée avant l'événement, synchronisation ensuite | S |
| F-CTL-07 | Journal des scans | M |
| F-CTL-08 | Statistiques d'entrée par tranche horaire | S |

### 4.8 Notifications et communication

| Réf. | Événement | Destinataire | Priorité |
| --- | --- | --- | --- |
| F-NOT-01 | Billet disponible (achat validé ou inscription) | Participant | M |
| F-NOT-02 | Paiement rejeté ou commande expirée | Participant | M |
| F-NOT-03 | Rappel la veille (fonction planifiée) | Détenteurs de billets valides | M |
| F-NOT-04 | Changement de lieu ou d'horaire | Détenteurs | M |
| F-NOT-05 | Annulation | Détenteurs | M |
| F-NOT-06 | Nouveau paiement à valider | Organisateur, gestionnaires | M |
| F-NOT-07 | Annonce libre de l'organisateur | Détenteurs | S |
| F-NOT-08 | Rappel quelques heures avant le début | Détenteurs | S |

Les appareils sont abonnés à un topic par événement (`event_{id}`). Les jetons sont aussi conservés dans `users/{uid}/devices` pour les notifications individuelles.

### 4.9 Tableau de bord et administration

| Réf. | Exigence | Priorité |
| --- | --- | --- |
| F-DSH-01 | Par événement : inscrits, billets vendus par type, revenus, taux de remplissage, entrées | M |
| F-DSH-02 | Liste des participants et export CSV | S |
| F-ADM-01 | Validation ou refus des organisateurs | M |
| F-ADM-02 | Suspension d'un événement ou d'un organisateur | M |
| F-ADM-03 | Signalement d'un événement par les utilisateurs | S |

## 5. Règles métier

| Réf. | Règle |
| --- | --- |
| R-01 | Un organisateur ne peut publier qu'après validation par l'admin |
| R-02 | La vente n'est possible que dans la fenêtre de vente et si l'événement est publié |
| R-03 | Une commande réserve le stock dès sa création et le libère à l'expiration ou au rejet |
| R-04 | Un billet ne peut être validé qu'une seule fois |
| R-05 | Un billet n'est valable que pour son événement |
| R-06 | Le total des billets émis ne dépasse jamais la capacité de la zone ni celle du concert |
| R-07 | Le client n'écrit jamais dans `tickets`, ni dans le statut des commandes, ni dans les compteurs |
| R-08 | L'application n'encaisse aucun argent : le participant paie directement l'organisateur |
| R-09 | Remboursements décidés et effectués par l'organisateur, jamais après la date de l'événement |
| R-10 | Un événement annulé notifie tous les détenteurs ; un événement terminé quitte le catalogue mais reste dans l'historique |
| R-11 | Un contrôleur n'accède qu'aux événements où il figure dans l'équipe |
| R-12 | Un concert en brouillon n'apparaît jamais dans le catalogue ; seuls les concerts publiés sont visibles |
| R-13 | Commission : 0 % pendant le pilote, puis forfait par événement payant (à décider) |

## 6. Exigences non fonctionnelles

| Domaine | Exigence |
| --- | --- |
| Plateforme | Android 8 et plus au lancement, testé sur un appareil d'entrée de gamme (2 Go de RAM) |
| Performance | Catalogue affiché en moins de 3 s en 3G ; affiches de moins de 300 Ko |
| Hors ligne | Persistance Firestore activée ; billets et QR consultables sans réseau ; liste de secours pour les contrôleurs |
| Fiabilité | Aucune survente ni dépassement de capacité, y compris avec 50 achats simultanés |
| Sécurité | Règles Firestore strictes, secret HMAC dans Secret Manager, App Check, aucune clé sensible dans l'application |
| Confidentialité | Données minimales ; l'organisateur ne voit que les participants de ses événements ; politique de confidentialité accessible |
| Langues | Français au lancement, malgache en V2 (textes externalisés avec vue-i18n dès le départ) |
| Coûts | Alerte de budget Google Cloud ; compteurs dénormalisés ; pas d'écoute temps réel sur de grosses collections |
| Maintenabilité | TypeScript strict, interfaces par collection, `FirestoreDataConverter`, tests des règles avec l'Emulator Suite |

## 7. Architecture technique

| Couche | Technologie |
| --- | --- |
| Interface | Vue 3, Ionic Vue, TypeScript, Pinia |
| Natif | Capacitor (push, notifications locales, partage, scan, luminosité) |
| Authentification | Firebase Auth avec custom claims |
| Base de données | Cloud Firestore |
| Logique serveur | Cloud Functions (TypeScript), plan Blaze |
| Notifications | Firebase Cloud Messaging (topics et jetons) |
| Fichiers | Firebase Storage (affiches, billets PDF) |
| Planification | Cloud Scheduler (rappels, expiration des commandes) |
| Tests | Firebase Emulator Suite |

Bibliothèques utiles : `qrcode` (génération du QR), `@capacitor-mlkit/barcode-scanning` (scan), `@capacitor/push-notifications`, `@capacitor/local-notifications`, `@capacitor/share`, `vue-i18n`, `date-fns`.

### 7.1 Génération et validation du QR code

1. À la validation du paiement ou à l'inscription gratuite, la Cloud Function crée le billet et calcule `qrToken = ticketId + "." + HMAC_SHA256(ticketId, SECRET)`.
2. Le secret reste dans Secret Manager ; il n'est jamais dans l'application.
3. L'application affiche le `qrToken` sous forme de QR avec la bibliothèque `qrcode`, y compris hors ligne.
4. Au scan, la fonction `validateTicket` vérifie la signature, l'événement, puis, dans une transaction, passe le billet de « valide » à « utilisé » et écrit le journal.
5. Un QR modifié, fabriqué ou copié d'un autre événement est refusé ; un QR déjà utilisé affiche l'heure du premier passage.

### 7.2 Structure du code

```
src/
├─ firebase/        config.ts, converters.ts
├─ types/           event.ts, ticket.ts, order.ts
├─ stores/          auth.ts, events.ts, tickets.ts
├─ services/        eventService.ts, orderService.ts, scanService.ts
├─ composables/     useAuth.ts, useRole.ts
├─ router/          index.ts + gardes par rôle
└─ views/           participant/, organizer/, staff/, admin/
functions/src/
├─ createOrder.ts        registerFree.ts
├─ submitPaymentRef.ts   confirmPayment.ts
├─ rejectPayment.ts      validateTicket.ts
├─ approveOrganizer.ts   expireOrders.ts
└─ reminders.ts          onEventUpdate.ts
```

## 8. Modèle de données Firestore

```
users/{uid}
  └─ devices/{tokenId}
organizerRequests/{uid}
events/{eventId}
  ├─ zones/{zoneId}
  ├─ ticketTypes/{typeId}
  └─ scanLogs/{logId}
orders/{orderId}
tickets/{ticketId}
reports/{reportId}
```

| Collection | Champs principaux |
| --- | --- |
| `users` | `displayName`, `email`, `phone`, `role`, `createdAt` |
| `events` | `organizerId`, `title`, `genre`, `description`, `posterUrl`, `lineup[]`, `venue {name, city, lat?, lng?}`, `doorsAt`, `startsAt`, `status`, `capacity` (somme des zones), `totalIssued`, `totalCheckedIn`, `team {uid: manager ou scanner}`, `paymentInstructions[]` |
| `zones` | `name`, `capacity`, `sold`, `reserved`, `color`, `order` |
| `ticketTypes` | `name`, `price`, `quantity`, `sold`, `reserved`, `zoneId`, `saleStart`, `saleEnd`, `maxPerOrder` |
| `orders` | `userId`, `eventId`, `organizerId`, `items[]`, `total`, `paymentMethod`, `paymentRef`, `status`, `expiresAt`, `rejectReason?`, `createdAt` |
| `tickets` | `orderId`, `eventId`, `ownerId`, `typeId`, `zoneId`, `zoneName`, `holderName?`, `qrToken`, `status`, `usedAt?`, `usedBy?` |
| `scanLogs` | `ticketId`, `scannedBy`, `zoneId`, `result` (ok, already\_used, invalid, wrong\_event, wrong\_zone), `at` |

Index composites : `events` (`status` + `startsAt`), `events` (`genre` + `startsAt`), `events` (`venue.city` + `startsAt`), `orders` (`organizerId` + `status` + `createdAt`), `tickets` (`ownerId` + `eventId`).

## 9. Cloud Functions

| Fonction | Type | Rôle |
| --- | --- | --- |
| `createOrder` | Callable | Transaction : vérifie la fenêtre de vente, le stock (`quantity - sold - reserved`) et la capacité, incrémente `reserved`, crée la commande avec `expiresAt` |
| `registerFree` | Callable | Pour les invitations gratuites créées par l'organisateur : même transaction, puis génère directement le billet |
| `submitPaymentRef` | Callable | Enregistre la référence, détecte les doublons, notifie l'organisateur |
| `confirmPayment` | Callable (équipe) | Passe la commande à « payée », convertit `reserved` en `sold`, crée les billets et leur `qrToken` |
| `rejectPayment` | Callable (équipe) | Rejette avec motif et libère le stock |
| `validateTicket` | Callable (contrôleur) | Vérifie signature, événement, statut ; marque « utilisé » ; écrit le journal |
| `approveOrganizer` | Callable (admin) | Pose le custom claim `organizer` |
| `expireOrders` | Planifiée (15 min) | Expire les commandes dépassées et libère le stock |
| `reminders` | Planifiée | Rappel la veille (9 h) et quelques heures avant |
| `onEventUpdate` | Trigger | Notifie en cas de changement de lieu, d'horaire ou d'annulation |

## 10. Sécurité

- Règles Firestore : lecture publique des événements publics et publiés uniquement ; écriture réservée à l'organisateur et aux gestionnaires ; `tickets` et `orders` en écriture interdite côté client ; compteurs modifiables uniquement par les fonctions.
- Isolation : un participant ne lit que ses billets et commandes ; un organisateur ne lit que ceux de ses événements ; un contrôleur ne lit que son événement.
- Brouillons : visibles uniquement par l'organisateur et son équipe.
- App Check contre les appels venant d'applications non officielles.
- Limite d'abus : 3 commandes en attente maximum par utilisateur.
- Journalisation des scans et des changements de statut.
- Tests des règles avec l'Emulator avant chaque publication.

## 11. Écrans

| Profil | Écrans |
| --- | --- |
| Participant | Accueil et filtres · Détail événement · Choix de la zone et des billets · Paiement et saisie de la référence · Statut de commande · Mes billets · Détail billet (QR) · Favoris · Profil et notifications |
| Organisateur | Tableau de bord · Mes événements · Créer ou modifier un événement · Billets et tarifs · Commandes à valider · Participants · Équipe · Annonces |
| Contrôleur | Choix de l'événement · Scanner · Résultat (vert, orange, rouge) · Compteur et historique · Recherche manuelle |
| Admin | Demandes d'organisateurs · Événements signalés · Statistiques globales |
| Commun | Connexion · Inscription · Mot de passe oublié · À propos et confidentialité · Aide (économie de batterie et notifications) |

## 12. Plan de réalisation (environ 10 h par semaine)

| Semaine | Contenu | Livrable |
| --- | --- | --- |
| 0 | Validation terrain : 3 à 5 organisateurs de concerts, maquettes | Un concert pilote identifié |
| 1 | Projet, Firebase, Emulator, Auth, rôles | Connexion et claims |
| 2 | Concerts : création, liste, détail | Catalogue |
| 3 | Zones, types de billets, règles de sécurité | Modèle figé |
| 4 | `registerFree` et `createOrder` avec transaction, expiration | Inscription et achat sans survente |
| 5 | Validation des paiements, génération des billets et QR signés | Billets avec QR |
| 6 | Mes billets, QR hors ligne, module contrôleur | Scan fonctionnel |
| 7 | Notifications, tableau de bord, équipe, administration | Boucle complète |
| 8 | Tests de charge, test sur Android d'entrée de gamme, corrections | Prêt pour le pilote |

## 13. Critères d'acceptation

1. 50 achats simultanés de la dernière place d'une zone : un seul réussit, et la capacité n'est jamais dépassée
2. Une commande non payée expire et libère le stock dans les délais prévus
3. Un billet est refusé au second scan, même depuis deux téléphones en même temps
4. Un QR modifié ou fabriqué est refusé
5. Un billet de l'événement A est refusé à l'entrée de l'événement B
6. Les billets et QR s'affichent sans connexion
7. Un concert en brouillon n'apparaît pas dans le catalogue
8. Un participant ne peut lire ni les billets ni les commandes d'un autre
9. Un organisateur non validé ne peut pas publier
10. Un contrôleur n'accède pas aux événements où il n'est pas dans l'équipe
11. La notification de la veille est reçue sur au moins 3 modèles d'Android différents
12. Le catalogue se charge en moins de 3 s en 3G

## 14. Risques

| Risque | Gravité | Mesure |
| --- | --- | --- |
| Périmètre trop large (places numérotées, paiement automatique) | Élevée | Rester sur les zones et le paiement manuel en version 1 |
| Aucun organisateur intéressé | Très élevée | Validation terrain avant de coder |
| Fausse référence de paiement | Élevée | Validation manuelle, détection des doublons |
| Faux organisateur ou faux événement | Élevée | Validation des organisateurs, signalement, suspension |
| Scanner en panne le jour J | Élevée | Liste de secours imprimée, mode hors ligne |
| Survente ou dépassement de capacité | Élevée | Transactions, tests de charge |
| Notifications bloquées sur certains téléphones | Moyenne | Notifications locales de secours, page d'aide |
| Facture Firebase inattendue | Moyenne | Alerte de budget, requêtes paginées |

## 15. Budget estimé

| Poste | Coût |
| --- | --- |
| Firebase (Spark puis Blaze avec quota gratuit) | 0 à quelques dollars par mois |
| Compte Google Play | 25 $ (une fois) |
| Compte Apple Developer (si iOS plus tard) | 99 $ par an |
| Nom de domaine (optionnel, utile pour les liens partageables) | 10 à 15 $ par an |

Prérequis : une carte de paiement internationale pour activer le plan Blaze (carte Visa prépayée possible).

## 16. Décisions à confirmer

| Sujet | Recommandation |
| --- | --- |
| Plateforme | Android uniquement au début |
| Type d'événement | Concerts uniquement ; placement par zones, sans places numérotées |
| Paiement V1 | Manuel avec référence |
| Billets | Non nominatifs par défaut, nominatifs en option |
| Organisateurs | Validés manuellement |
| Invitations gratuites | Générées par l'organisateur (artistes, presse, partenaires) |
| Nom de l'application | À choisir et à vérifier sur le Play Store |
| Modèle économique | Gratuit pour 2 à 3 événements, puis forfait par événement payant |

## 17. Évolutions futures

Paiement automatique par API, liste d'attente, billets transférables, QR rotatif d'auto-pointage, codes promotionnels, programmes multi-scènes pour les festivals, places numérotées avec plan de salle, statistiques avancées, remboursements assistés, version iOS, interface en malgache, partenariats avec salles et organisations.
