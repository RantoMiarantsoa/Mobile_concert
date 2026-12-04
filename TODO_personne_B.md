# Todo complet — Personne B (achat, paiement, billets, QR et scan)

Ce document traduit les responsabilités de B en travaux concrets, avec le **quoi**, la **raison métier** et le **code/fichier à produire**. Il complète `TODO_sprints_billetterie.md` et le cahier des charges. La priorité est le parcours utilisable : catalogue → réservation → paiement manuel → billet QR → contrôle.

## 1. Périmètre et règles communes

### Ce que B prend en charge

- Firebase côté serveur : Cloud Functions TypeScript, règles et données de démonstration.
- Catalogue et choix du billet côté participant.
- Création et expiration des commandes, sans survente.
- Déclaration puis validation/rejet du paiement manuel.
- Création des billets, QR signé et affichage de « Mes billets ».
- Scan et validation atomique des billets, résultats et journal.

### Ce que B ne doit jamais déléguer au client

Le client peut afficher les événements et envoyer une demande. Seules les fonctions serveur changent les statuts des commandes/billets, les compteurs `sold`/`reserved`, créent un `qrToken`, ou marquent un billet utilisé. Ne jamais embarquer le secret HMAC dans Vue, `.env` client ou l’APK.

### À convenir avec A avant d’intégrer

- Garder un modèle partagé unique : `events/{eventId}/zones/{zoneId}`, `events/{eventId}/ticketTypes/{typeId}`, `orders/{orderId}`, `tickets/{ticketId}`, `events/{eventId}/scanLogs/{logId}`.
- A fournit les écrans et l’édition du concert. B fournit les noms/export des services et des Cloud Functions callable. A appelle ces interfaces sans écrire directement les commandes ou billets.
- Les demandes de confirmation/rejet faites depuis l’interface d’A appellent `confirmPayment` et `rejectPayment` de B. La fonction serveur vérifie que l’appelant est propriétaire/gestionnaire du concert.
- Règle à arbitrer : le plan de sprint demande une expiration à 15 minutes, tandis que le cahier des charges décrit 2 h pour saisir la référence puis 24 h de validation. Pour le pilote, reprendre la durée explicitement décidée par l’équipe et la mettre dans une constante serveur; ne pas coder les deux politiques en parallèle. Le guide ci-dessous emploie 15 min si l’objectif est la démo sprint.

## 2. État de départ du dépôt

Ce document a été rédigé avant les sprints. L’état actuel du dépôt comprend déjà Firebase Emulator Suite, `functions/` TypeScript, les types/converters, le catalogue, `createOrder` et `expireOrders`. Pour Sprint 3, réutiliser ces contrats et conserver les statuts métier français existants (`paiement_en_attente`, `validation_en_attente`, `payée`, `rejetée`, `expirée`; billet `valide`, `utilisé`, `annulé`).

## 3. Arborescence cible de B

```text
app/
  src/
    firebase/config.ts                 # connexion Firebase client + persistance
    services/catalogService.ts         # lecture publique et pagination
    services/orderService.ts           # appels callable createOrder, submitPaymentRef
    services/ticketService.ts          # billets du participant
    services/scanService.ts            # appel validateTicket
    views/participant/CataloguePage.vue
    views/participant/ConcertPage.vue
    views/participant/CheckoutPage.vue
    views/participant/PaymentPage.vue
    views/participant/MyTicketsPage.vue
    views/participant/TicketPage.vue
    views/staff/ScannerPage.vue
    components/TicketQr.vue
functions/
  src/index.ts                         # exports des fonctions
  src/createOrder.ts
  src/expireOrders.ts
  src/submitPaymentRef.ts
  src/confirmPayment.ts
  src/rejectPayment.ts
  src/validateTicket.ts
  src/shared/auth.ts                   # contrôles rôle/équipe
  src/shared/stock.ts                  # ajustements de stock partagés
  src/shared/qr.ts                     # signature HMAC serveur
  package.json, tsconfig.json
firestore.rules
firestore.indexes.json
firebase.json                          # emulators, rules, functions
scripts/set-role.*                     # script local sécurisé pour claims
scripts/seed.*                         # événement, zones, billets de démonstration
```

Les noms précis des scripts (TS/JS) peuvent suivre l’outillage choisi, mais les responsabilités et chemins `functions/src` restent explicites.

## 4. Sprint 1 — socle Firebase et données

### 4.1 Initialiser Firebase et les émulateurs

**QUOI** — Configurer Firebase Auth, Firestore, Functions et Storage; démarrer les émulateurs pour développer sans données de production.

**POURQUOI** — Les achats et scans reposent sur des autorisations et transactions serveur. Les émulateurs permettent d’exécuter le parcours et d’essayer les règles sans toucher aux vraies données.

**COMMENT**

- À la racine, créer `firebase.json` avec les ports `auth`, `firestore`, `functions`, `storage` et le chemin `firestore.rules`.
- Créer `.firebaserc` pour l’identifiant de projet de développement; ne pas committer des secrets ou identifiants de production.
- Dans `functions/package.json`, ajouter scripts `build`, `serve`, `deploy` et dépendances Firebase Admin/Functions, TypeScript.
- Dans `functions/tsconfig.json`, activer `strict`; compiler `src/` vers `lib/`.
- Compléter `app/src/firebase/config.ts` avec `initializeApp`, Auth, Firestore, Functions; connecter les émulateurs uniquement en mode local.
- Activer la persistance Firestore côté client afin que les billets déjà lus restent consultables hors connexion.
- Garder les variables client publiques dans `app/.env.local` (ex. `VITE_FIREBASE_API_KEY`) et exclure ce fichier de Git. Les clés Firebase client ne sont pas des secrets d’autorisation : les règles et App Check font la sécurité.

**Fini quand** — La connexion à l’émulateur est démontrable, l’app et les fonctions ciblent le même projet local, et un redémarrage des émulateurs ne requiert pas de configuration manuelle cachée.

### 4.2 Fixer les types et le modèle de données

**QUOI** — Aligner les types partagés avec le cahier des charges avant d’écrire les transactions.

**POURQUOI** — B et A doivent écrire/lire la même structure, sinon les règles de stock, les écrans et les fonctions divergent.

**COMMENT** — Vérifier/modifier les fichiers existants :

- `app/src/types/event.ts` : `price` de `TypeBillet` doit être un `number` en Ariary (le type actuel `string` ne convient pas au calcul); `InstructionPaiement` garde le numéro et titulaire; timestamps restent des `Timestamp` côté lecture.
- `app/src/types/order.ts` : une ligne garde `typeId`, `zoneId`, `qty`, `unitPrice`; commande garde `userId`, `eventId`, `organizerId`, `items`, `total`, `paymentMethod`, `paymentRef`, `status`, `expiresAt`, `createdAt`.
- `app/src/types/status.ts` : statuts stricts et cohérents avec l’UI, par ex. `pending_payment`, `pending_validation`, `paid`, `rejected`, `expired`; billet `valid`, `used`, `cancelled`.
- `app/src/types/ticket.ts` : ajouter `wrong_zone` à `ResultatScan` si le contrôle par zone est retenu; noter que cette fonction est souhaitable et peut être reportée si le MVP ne scanne que par concert.
- `app/src/firebase/converters.ts` : conserver les converters existants, vérifier chaque type exporté et ne jamais convertir silencieusement un nombre/prix invalide.
- `app/src/types/index.ts` : exporter tous les types utilisés par les services et les vues.
- Ajouter `app/src/types/catalog.ts` si nécessaire pour définir `EventCard` ou les filtres, sans dupliquer le document Firestore complet.

**Fini quand** — Les types compilent en mode strict, A valide ces interfaces, et les documents seed correspondent champ par champ.

### 4.3 Règles Firestore et rôles de test

**QUOI** — Écrire les règles de sécurité et un petit outil local pour poser les custom claims de test.

**POURQUOI** — Masquer les boutons dans l’interface ne protège pas la billetterie. Un participant ne doit ni publier un concert ni falsifier ses billets; un contrôleur ne doit agir que sur un concert qui lui est attribué.

**COMMENT**

- `firestore.rules` : lecture publique des seuls concerts `published`; lecture des brouillons par propriétaire/équipe; lecture privée des commandes/billets par participant concerné et équipe autorisée; `orders`, `tickets`, compteurs et journaux en écriture client refusée.
- `events` : autoriser à l’organisateur propriétaire les champs éditoriaux nécessaires, mais interdire côté client la modification directe de compteurs et les changements qui contournent les contraintes de capacité. En cas de doute, rendre le chemin serveur seul.
- Sous-collections zones/ticketTypes : lecture publique seulement pour concert publié; écriture contrôlée propriétaire/gestionnaire et aucun changement de `sold`/`reserved` depuis le client.
- Ajouter les règles Storage seulement si B configure également Storage pour l’équipe; l’upload d’affiche relève principalement d’A.
- `scripts/set-role.*` : utiliser Firebase Admin dans un script lancé localement; arguments `uid` et rôle (`organizer`, `scanner`, `participant`); appeler `setCustomUserClaims`; ne jamais exposer la clé de service au client ni la committer.
- Garder les affiliations `manager`/`scanner` par concert dans `events/{id}.team` et vérifier l’UID dans les fonctions. Les claims globaux ne remplacent pas cette vérification.

**Fini quand** — Les accès refusés par défaut; un participant ne peut pas écrire un billet ou lire la commande d’un autre, et le propriétaire/contrôleur de test possède les accès strictement attendus.

### 4.4 Seed de démonstration

**QUOI** — Créer `scripts/seed.*` qui insère un concert publié, deux zones (Fosse, VIP) et au moins deux types de billets.

**POURQUOI** — Le seed débloque le catalogue si la création de concert d’A n’est pas prête et fournit un jeu de données reproductible.

**COMMENT** — Le script doit être idempotent (IDs fixes ou remplacement contrôlé), avec un organisateur UID connu, dates de concert futures, fenêtre de vente ouverte, capacité et compteurs cohérents (`sold=0`, `reserved=0`), `zoneId` valide pour chaque type, consignes Mobile Money factices clairement réservées à l’émulateur. Ne pas mettre de vraies coordonnées de paiement dans Git.

**Fini quand** — L’exécution répétée ne crée pas des copies infinies; Catalogue affiche le concert; test avec un brouillon confirme qu’il demeure caché.

## 5. Sprint 2 — catalogue et réservation anti-survente

### 5.1 Catalogue, détail et choix des billets

**QUOI** — Construire les vues participant qui affichent les concerts à venir, les zones, types, prix et places disponibles.

**POURQUOI** — Le spectateur doit comprendre ce qu’il achète et ne pas sélectionner un billet hors vente ou complet.

**COMMENT**

- `app/src/services/catalogService.ts` : requête Firestore `events` filtrée par `status == 'published'` et `startsAt >= maintenant`, triée par `startsAt`, `limit(20)`, pagination avec `startAfter`. Charger zones/types à l’ouverture du détail, pas en écoute temps réel globale.
- `app/src/views/participant/CataloguePage.vue` : états chargement/vide/erreur, cartes d’événement et pagination.
- `app/src/views/participant/ConcertPage.vue` : détail, zone puis type, prix et indicateur complet.
- Disponibilité affichée = `max(0, min(quantity - sold - reserved, capacity - sold - reserved))`. Cette valeur d’interface est indicative : la fonction serveur recalcule toujours sous transaction.
- Bloquer les quantités non entières, négatives, nulles, au-dessus de `maxPerOrder`, et les billets dont la fenêtre de vente est fermée. C’est du confort d’interface seulement, la fonction refait toutes les vérifications.

**Fini quand** — Un brouillon est invisible; un événement publié apparaît dans l’ordre de date; zone/type complet ou hors vente ne peut pas être choisi.

### 5.2 Fonction `createOrder`

**QUOI** — Créer la commande et réserver le stock via une Cloud Function callable et une transaction Firestore.

**POURQUOI** — Deux acheteurs peuvent demander la dernière place en même temps. Une transaction serveur fait qu’un seul réussit et évite le dépassement des stocks de type ou de zone.

**COMMENT** — `functions/src/createOrder.ts`, export `createOrder` depuis `functions/src/index.ts`.

1. Exiger `request.auth`; vérifier la forme des lignes, quantité entière positive, maximum par ligne et maximum par commande.
2. Charger concert, zones/types concernés et commandes en attente du participant. Limiter à 3 commandes en attente. Réaliser toutes les lectures transactionnelles avant les écritures.
3. Vérifier concert publié; pour chaque type, appartenance à l’événement, dates de vente, `zoneId` identique à celui demandé, stock du type disponible.
4. Grouper les lignes par zone et sommer leurs quantités avant vérification. Pour chaque zone, contrôler `capacity - sold - reserved` contre le total demandé pour cette zone.
5. Si une condition échoue, lever une erreur callable claire (`failed-precondition`, `resource-exhausted`, etc.); ne faire aucune écriture partielle.
6. En succès, incrémenter `reserved` du type et de chaque zone; créer `orders/{orderId}` avec `userId`, `eventId`, `organizerId`, lignes/prix figés, `total`, statut `pending_payment`, `createdAt`, `expiresAt`.
7. Retourner `orderId`, `total`, `expiresAt`; ne pas faire confiance au prix, UID, statut ou expiration envoyés par l’app.

Exemple de contrat côté app dans `app/src/services/orderService.ts` :

```ts
export interface CreateOrderInput {
  eventId: string
  items: Array<{ typeId: string; zoneId: string; qty: number }>
}

export interface CreateOrderResult {
  orderId: string
  total: number
  expiresAt: string // ISO côté retour callable, converti en Date côté UI
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const call = httpsCallable<CreateOrderInput, CreateOrderResult>(functions, 'createOrder')
  return (await call(input)).data
}
```

**Note de transaction** — Firestore peut relancer le callback de transaction; aucun effet externe (notification, création d’ID incohérente, paiement) ne doit se produire dans ce callback. Pour garder un identifiant stable pendant les reprises, générer les références avant la transaction ou utiliser `doc()` pour préparer les IDs.

**Fini quand** — Une seule des demandes concurrentes pour la dernière place réussit; aucun compteur ne devient négatif ou supérieur à la capacité; la commande est visible pour son propriétaire seulement.

### 5.3 Expiration des commandes

**QUOI** — `functions/src/expireOrders.ts`, fonction planifiée (toutes les 15 minutes selon le sprint) qui expire les commandes échues.

**POURQUOI** — Une commande abandonnée ne doit pas immobiliser les places indéfiniment.

**COMMENT** — Rechercher les commandes `pending_payment`/`pending_validation` avec `expiresAt <= now` selon la politique métier décidée; pour chaque commande, transaction idempotente : relire la commande, quitter si déjà terminée, marquer `expired`, décrémenter `reserved` sur chaque type et zone à partir des lignes. S’assurer qu’une même commande ne libère jamais le stock deux fois. Respecter les limites de taille des lots et traiter par pages.

**Fini quand** — Une commande échue libère exactement ses unités; une commande payée/rejetée ne voit pas son stock modifié par un passage ultérieur du planificateur.

## 6. Sprint 3 — paiement, QR et contrôle

### 6.1 Déclaration de référence de paiement

**QUOI** — `submitPaymentRef` et les vues d’instructions/saisie de référence.

**POURQUOI** — Le paiement est effectué hors application directement à l’organisateur; la référence permet à celui-ci de rapprocher le transfert.

**COMMENT**

- `app/src/views/participant/PaymentPage.vue` : afficher l’opérateur, le numéro, titulaire, total et code de commande; permettre de saisir opérateur + référence.
- `app/src/services/orderService.ts` : callable `submitPaymentRef({orderId, paymentMethod, paymentRef})`.
- `functions/src/submitPaymentRef.ts` : exiger l’utilisateur propriétaire, statut encore payable, commande non échue, référence normalisée non vide; détecter une référence déjà utilisée (idéalement unicité serveur par opérateur/référence avec document d’index dédié, écrite dans la même transaction); mettre `paymentMethod`, `paymentRef`, `status='pending_validation'`.
- Toute notification à l’organisateur peut être reportée; au minimum, la commande apparaît dans sa liste « à valider » fournie par A.
- Ne pas prétendre que l’app a vérifié le transfert : la validation est manuelle.

**Fini quand** — Le participant ne peut modifier que sa propre commande encore active; même référence ne peut pas être réutilisée.

### 6.2 Confirmation du paiement et émission des billets

**QUOI** — `confirmPayment` transforme les réservations en ventes et crée un billet par place.

**POURQUOI** — Le QR n’est émis qu’après vérification humaine du paiement; l’émission doit être atomique et idempotente.

**COMMENT** — `functions/src/confirmPayment.ts` :

- Vérifier l’appelant est `organizerId` ou `team[uid] == 'manager'`; vérifier le statut `pending_validation` et la référence est présente.
- Dans une transaction, relire commande et compteurs; si déjà `paid`, retourner le résultat existant sans créer de doublons; refuser si le statut ne permet pas confirmation.
- Pour chaque ligne, décrémenter `reserved`, incrémenter `sold` sur le type ET la zone; incrémenter les agrégats de l’événement si ceux-ci sont tenus à jour.
- Créer `qty` documents billet avec `orderId`, `eventId`, `ownerId`, `typeId`, `zoneId`, `zoneName`, `qrToken`, `status:'valid'`, puis passer commande à `paid`.
- Faire attention à la limite d’écritures transactionnelles Firestore; valider une limite raisonnable de quantités par commande, et si nécessaire partitionner avec un état intermédiaire fiable plutôt que perdre l’atomicité.
- Mettre l’émission de jetons en fonctions pures testables; jamais calculée dans le navigateur.

**Signature QR** — `functions/src/shared/qr.ts` : lire `QR_HMAC_SECRET` depuis Secret Manager/secret paramétré des Functions; calculer `HMAC_SHA256(ticketId, secret)`; token `ticketId.signature`. Ne jamais renvoyer la clé secrète, seulement le token signé.

**Fini quand** — Confirmation crée exactement autant de billets que de places; une seconde confirmation ne double ni billets ni compteurs; les compteurs de type et zone restent cohérents.

### 6.3 Rejet et libération de stock

**QUOI** — `rejectPayment` avec motif obligatoire ou suffisamment explicite.

**POURQUOI** — Une fausse référence ou un paiement non reçu doit libérer rapidement la place.

**COMMENT** — Vérifier organisateur/gestionnaire; limiter aux statuts en attente de validation; transaction idempotente : marquer `rejected`, écrire `rejectReason`, décrémenter `reserved` de chaque type/zone. Ne pas toucher à `sold`. Si déjà rejetée/expirée, retourner sans deuxième décrément.

**Intégration A** — Documenter clairement callable name et input/output pour que les boutons d’A les appellent. Ne pas donner à l’interface un droit d’écriture directe.

### 6.4 Mes billets et rendu QR

**QUOI** — Liste des billets du participant, regroupée par événement, avec zone et QR.

**POURQUOI** — L’acheteur doit retrouver ses billets même sans connexion réseau au lieu du concert.

**COMMENT**

- `app/src/services/ticketService.ts` : requête `tickets` par `ownerId == auth.uid`, pagination si nécessaire, converter `ticketConverter`.
- `app/src/views/participant/MyTicketsPage.vue` : groupes par `eventId`, statut et zone visibles.
- `app/src/views/participant/TicketPage.vue` + `app/src/components/TicketQr.vue` : générer une image QR depuis la chaîne `qrToken` avec la lib QR retenue; afficher événement, zone, statut; ne jamais encoder de données sensibles inutiles.
- Vérifier persistance Firestore (`enableIndexedDbPersistence` ou mécanisme compatible avec la version Firebase utilisée) et l’affichage à partir du cache. Un billet non encore téléchargé ne peut pas être promis hors ligne.
- L’interface doit afficher explicitement l’état de réseau/cache lorsque cela aide le participant.

**Fini quand** — Un billet valide et son QR déjà synchronisés s’affichent téléphone en mode avion; un billet d’un autre compte ne se charge pas.

### 6.5 Scanner et `validateTicket`

**QUOI** — Écran contrôleur, lecture caméra, validation serveur, résultat vert/orange/rouge et journal.

**POURQUOI** — Empêcher la réutilisation, les QR falsifiés et l’entrée à un autre concert; deux téléphones ne doivent pas accepter le même billet.

**COMMENT**

- Installer/configurer `@capacitor-mlkit/barcode-scanning` si compatible avec la version Capacitor du dépôt; gérer permission refusée, annulation et retour d’écran. Si la dépendance native bloque la démo Web, documenter un mode de simulation réservé au développement.
- `app/src/views/staff/ScannerPage.vue` : sélectionner uniquement un concert autorisé, démarrer/arrêter la caméra proprement, empêcher les scans répétés du même cadre avant réponse.
- `app/src/services/scanService.ts` : callable `validateTicket({eventId, qrToken, scannedZoneId?})`.
- `functions/src/validateTicket.ts` : exiger utilisateur connecté et vérifier `organizerId`/équipe contrôleur de ce concert; parser `ticketId.signature`; recalculer HMAC en temps constant; dans une transaction, charger billet, vérifier signature, appartenance à l’événement, statut `valid`, puis passer à `used`, renseigner `usedAt`, `usedBy`, incrémenter `totalCheckedIn` et écrire `scanLogs`.
- Retourner une valeur métier contrôlée (`ok`, `already_used` + `usedAt`, `invalid`, `wrong_event`, éventuellement `wrong_zone`). Ne pas renvoyer de données du billet à un contrôleur non autorisé.
- Deux scans en concurrence : transaction sérialisée; le premier obtient `ok`, le second `already_used` avec l’heure du premier passage.
- `app/src/types/ticket.ts` : garder les résultats synchronisés au contrat callable. Mauvaise zone est orange avec la zone attendue si cette option est activée.
- Le contrôle en ligne est requis pour empêcher deux scans simultanés sur des appareils séparés. Le vrai mode de secours hors ligne est hors MVP; ne pas afficher « validé » si le serveur n’a pas répondu.

**Fini quand** — Un QR modifié, d’un autre concert ou déjà utilisé est refusé; deux téléphones ne peuvent pas accepter le même billet; chaque essai est journalisé; seul un contrôleur assigné peut valider.

> État réalisé dans ce dépôt : interfaces de paiement, référence unique, confirmation/rejet idempotents, secret HMAC lié à Secret Manager, billets QR avec persistance locale, écran scanner ML Kit et callable de validation. `npm --prefix functions run test:sprint3` vérifie le paiement, les billets, le double scan concurrent, les QR invalides et le mauvais concert; `npm --prefix app run test:rules` vérifie les lectures privées. La vérification caméra sur appareil réel et le mode avion restent à faire après reprise de l’installation Android prévue séparément.

## 7. Tests de recette à exécuter avec l’émulateur et sur téléphone

Le cahier des charges demande les essais ci-dessous; faire les vérifications en priorité sur Emulator Suite, puis sur un vrai appareil pour caméra, navigation et persistance.

- 50 demandes simultanées de la dernière place : une seule commande réussit.
- Deux types d’une même zone ne dépassent jamais ensemble la capacité de zone.
- Quantité nulle/négative, type hors vente, concert brouillon, mauvaise zone : commande rejetée sans compteur changé.
- 3 commandes en attente : la suivante est refusée; expiration libère une seule fois les réservations.
- Référence de paiement dupliquée : rejetée; non-propriétaire ne peut pas soumettre/consulter la commande.
- Rejet libère `reserved`; confirmation convertit `reserved` vers `sold` exactement une fois.
- Paiement confirmé génère autant de QR que de billets; token altéré refusé.
- Deux scans concurrents du même QR : un seul `ok`; scan d’un autre événement refusé.
- Contrôleur non assigné refusé; propriétaire ne lit pas les commandes d’un autre événement.
- Billet déjà chargé consultable hors connexion; caméra fonctionne sur Android cible.

## 8. Ordre de travail conseillé et critères globaux

1. Rôles + Firebase Emulator + modèle convenu (dès Sprint 1).
2. Seed et règles minimales; débloquer A avec les contrats de données.
3. `createOrder` transactionnel, puis catalogue/choix (Sprint 2).
4. expiration et essais de concurrence.
5. déclaration, confirmation/rejet, billets/QR.
6. scan en ligne et fonction `validateTicket` en priorité absolue le jeudi.
7. recette sur appareil réel; corriger les bloqueurs avant tout bonus.

**B a terminé le MVP quand** le catalogue montre un concert publié, un participant réserve et déclare un paiement, un organisateur le confirme ou le rejette, un paiement confirmé fait apparaître un QR hors ligne, et un contrôleur autorisé scanne une seule fois le billet avec les résultats attendus.

## 9. Après le MVP seulement

Notifications push, filtres complets du catalogue, recherche contrôleur manuelle, scans par zone si non requis pour la démo, export, mode contrôleur hors ligne, invitations gratuites et bonus du vendredi. Ne pas les commencer avant que l’achat, l’émission du billet et le scan fonctionnent sur un téléphone réel.
