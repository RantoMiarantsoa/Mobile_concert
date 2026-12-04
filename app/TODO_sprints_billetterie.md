# Plan de travail par sprint — Application de billetterie de concerts



### Informations générales
[] Équipe : 2 personnes ·
[] Période : mardi 1er décembre → vendredi 4 décembre 2026
[] Livraison cible : jeudi 3 au soir ·
[] Vendredi 4 = marge de sécurité et bonus
[] Projet Firebase : concert[]3f782 ·
[] Dernière mise à jour : mercredi 2 décembre
[] Services utilisés : Firestore, Authentication, Cloud Messaging (plan gratuit Spark, pas de Blaze)



## 1. Organisation technique sans Cloud Functions


Toute la logique qui était dans les fonctions passe dans le front (transactions Firestore). La sécurité repose alors sur firestore.rules, qui devient la tâche la plus importante du projet.


### Remplacement des anciennes fonctions

### Ensemble (matin, environ 1 h 30)
- [ ] Brainstorming : confirmer le périmètre et la répartition
- [ ] Créer le dépôt Git, les branches et les conventions (une branche par fonctionnalité)
- [x] Définir le **modèle figé** : `events`, `zones`, `ticketTypes`, `orders`, `tickets`, `scanLogs` (voir cahier des charges, section 8)
- [x] Écrire les types TypeScript et les converters Firestore (`types/event.ts`, `ticket.ts`, `order.ts`, `firebase/converters.ts`)

### Personne A
- [ ] Projet Vue 3 + Ionic + Capacitor + TypeScript + Pinia, build Android qui tourne (build Web et projet Android prêts; APK bloqué par SDK Android absent)
- [x] Authentification email et mot de passe (inscription, connexion, mot de passe oublié; comptes test vérifiés sur Auth Emulator)
- [x] Profil minimal (nom, téléphone)
- [x] Routeur avec gardes par rôle (`useRole`)
- [x] Squelette des vues : `participant/`, `organizer/`, `staff/`
- [x] Navigation de base selon le rôle

### Personne B
- [x] Projet Firebase local de démo : Auth, Firestore, Functions, Storage (pas de projet cloud de production configuré)
- [x] Configuration Emulator Suite prête et démarrée (`firebase.json`, `.firebaserc`; JDK 21)
- [x] Projet `functions/` en TypeScript
- [x] **Script de rôles** : poser les custom claims (organisateur, contrôleur, participant de test), vérifié sur l’émulateur
- [x] **Script de seed** : 1 concert, 2 zones (Fosse, VIP), types de billets, exécuté sur l’émulateur
- [x] Règles Firestore de base :
  - [x] lecture publique des concerts publiés uniquement
  - [x] écriture des concerts réservée à l'organisateur propriétaire
  - [x] aucune écriture client sur `orders`, `tickets`, `sold`, `reserved`
- [x] Premiers tests des règles avec l'Emulator (4 tests passent)

### Fini quand
- [ ] Les deux personnes se connectent sur un vrai téléphone et voient l'écran de leur rôle (à faire sur appareil réel)
- [x] Le seed s'exécute et le concert de test existe dans l'émulateur
| Ancienne fonction | Nouvelle solution |
|[]|[]|
| createOrder | creerCommande : runTransaction dans services/orders.ts |
| expireOrders (planifiée) | Libération à la demande : libererCommandesExpirees appelée avant une commande et à l'ouverture de « Commandes à valider » |
| submitPaymentRef | soumettreReferencePaiement : mise à jour par le propriétaire de la commande |
| confirmPayment / rejectPayment | confirmerPaiement / rejeterPaiement : transactions lancées par l'organisateur du concert |
| QR signé HMAC + Secret Manager | jetonQR : jeton aléatoire long (128 bits), vérifié en lisant le billet dans Firestore |
| validateTicket | validerBillet : transaction du contrôleur assigné (services/scan.ts) |
| Storage posters/{eventId} | Affiche compressée (moins de 200 Ko) stockée dans affiches/{eventId} (document séparé du concert) |
| Notification par fonction | Bonus : seulement des notifications de test depuis la console FCM |

Limites assumées : une transaction cliente ne peut pas faire de requête (lecture par référence uniquement), donc la libération des commandes expirées liste d'abord les commandes expirées, puis traite chacune dans une transaction. Les règles doivent empêcher un client de tricher sur billetsVendus et placesReservees.


## 2. Répartition des rôles

|  | Personne A : Organisateur et front | Personne B : Achat, QR, scan et règles |
| Zone | Création et modification de concert, affiche, « Mes événements », « Commandes à valider », services/events.ts | Catalogue, services/orders.ts, services/scan.ts, paiement, QR, scan, firestore.rules et ses tests |
||--|

## 3. Parcours principal à livrer


Créer un concert → l'acheter → recevoir le QR → se faire scanner à l'entrée.

### Personne B : catalogue et commande
- [x] Catalogue : concerts publiés uniquement, triés par date, pagination par 20
- [x] Détail du concert : zones, prix, places restantes et état complet/hors vente
- [x] Choix du type de billet et de la quantité
- [x] **`createOrder`** en transaction : contrôle de la fenêtre de vente et du statut publié
- [x] Disponibilité recoupée avec le stock du type et la capacité de zone; demandes groupées par zone
- [x] Réservation atomique des compteurs `reserved` du type et de la zone
- [x] Création de commande avec expiration à 15 minutes
- [x] Limite de 3 commandes actives par utilisateur
- [x] **`expireOrders`** planifiée toutes les 15 minutes, idempotente, libère les réservations type/zone
- [x] Test d'intégration : deux demandes concurrentes sur la dernière place, une seule passe

> Vérification : build app/functions, `test:concurrency` (2 achats simultanés, une seule réussite) et `test:expiration` (compteurs libérés une seule fois) passent sur émulateurs. La création d'événement et l'affiche restent des dépendances Personne A; les essais téléphone et APK restent reportés avec Android Studio.

## 4. Conventions communes du projet

### Fini quand
- [ ] Un organisateur crée, publie un concert avec affiche, et il apparaît dans le catalogue
- [x] Un brouillon n'apparaît pas dans le catalogue (requête filtrée sur `status == 'publié'`)
- [x] Deux achats simultanés de la dernière place : un seul passe (vérifié sur émulateur)
Noms de champs en français, identiques à src/types : titre, statut, urlAffiche, organisateurId, billetsVendus, placesReservees, idZone, idTypeBillet, jetonQR, expireLe, creeLe.
Valeurs de statut avec accents : 'brouillon', 'publié', 'payée', 'utilisé', etc. Une faute d'accent ne produit aucune erreur, juste des listes vides.
Dates en texte ISO UTC (new Date().toISOString()), jamais de Timestamp ni de serverTimestamp().
Rôles : claim role = 'organisateur', 'controleur' ou 'participant' ; le contrôleur est assigné à un concert dans equipe du concert.
Un seul fichier Firebase côté front : src/firebase/index.ts (un seul initializeApp).
Un seul type utilitaire d'identifiant : AvecIdentifiant<T>.
Le front passe par des services (services/events.ts, services/orders.ts, services/scan.ts), jamais par du code Firestore écrit directement dans les pages.
Émulateurs ou vrai projet : une seule variable, VITE_USE_EMULATORS (à false pour l'APK final).

## 5. Règles de fonctionnement de l'équipe

Point quotidien de 10 min le matin : fait hier, prévu aujourd'hui, blocages.
Une seule tâche « En cours » par personne.
Un item est fini seulement s'il marche sur un vrai téléphone.
Pas de nouvelle fonctionnalité le dernier jour.
Repli mercredi 13 h : si le formulaire de concert n'est pas utilisable, on bascule sur le script de seed.
Repli jeudi 18 h : si le scan ne marche pas, on arrête tout le reste pour le finir.

## 6. Sprint 1 — Mardi 1er décembre : mise en place du socle

### Personne B : paiement, QR, scan (priorité absolue)
- [x] Écran d'instructions de paiement : opérateur, numéro, titulaire, montant, code de commande et référence
- [x] `submitPaymentRef` : vérification propriétaire/expiration, normalisation et unicité de référence
- [x] `confirmPayment` : conversion `reserved` → `sold`, création idempotente des billets
- [x] QR signé `ticketId.HMAC_SHA256(ticketId, SECRET)`; secret lié via Secret Manager Functions
- [x] `rejectPayment` : motif obligatoire et libération idempotente du stock
- [x] « Mes billets » : événements, zone, statut et QR local; persistance Firestore activée
- [x] **Écran contrôleur** :
  - [x] choix du concert assigné
  - [x] scan caméra (`@capacitor-mlkit/barcode-scanning`) et saisie de secours en développement
  - [x] `validateTicket` transactionnel : signature, concert, statut, passage à « utilisé »
  - [x] résultats vert/orange/rouge, avec l'heure du premier passage
  - [x] compteur d'entrées
  - [x] journal des scans

> Vérification serveur : `npm --prefix functions run test:sprint3` passe sur Auth/Firestore/Functions Emulator (référence dupliquée, confirmation et rejet idempotents, billets signés, QR falsifié, mauvais concert, deux scans concurrents). Les tests de règles Firestore passent également. Le scan caméra sur téléphone et l’affichage en mode avion restent à vérifier quand Android Studio et le SDK seront installés.

But : les deux personnes sont connectées sur un téléphone, avec les rôles et le modèle de données en place.

### Ensemble (après-midi, tests de recette)
- [ ] 50 achats simultanés de la dernière place d'une zone : un seul réussit
- [ ] Deux types de billets d'une même zone ne dépassent jamais la capacité de la zone
- [x] Un billet est refusé au second scan, même en deux requêtes concurrentes (Emulator)
- [x] Un QR modifié ou fabriqué est refusé (Emulator)
- [x] Un billet du concert A est refusé à l'entrée du concert B (Emulator)
- [ ] Les billets et QR s'affichent sans connexion
- [x] Un participant ne lit ni les billets ni les commandes d'un autre (tests de règles)
- [ ] Un participant ne peut ni créer, ni publier, ni modifier le concert d'un autre
- [ ] Une affiche de plus de 300 Ko est compressée, un fichier non image est refusé
- [ ] Test sur un Android d'entrée de gamme

## 7. Sprint 2 — Mercredi 2 décembre : création du concert et achat


But : un organisateur crée un concert, et un participant peut commander sans survente.


### Travail de la personne A — Création du concert

[] Écran « Mes événements » (liste des concerts de l'organisateur)
[x] Formulaire du concert : titre, genre, lieu (nom, ville), date, ouverture des portes, heure de début
[x] Ajout dynamique des zones (nom, capacité, couleur) ; zone « Général » créée par défaut si aucune
[x] Ajout dynamique des types de billets (nom, prix, quantité, zone, limite par commande, dates de vente)
[] Saisie des instructions de paiement (opérateur, numéro, titulaire)
[] Validations :
[x] au moins une zone
[x] capacité supérieure à 0
[x] chaque type de billet rattaché à une zone
[x] quantités cohérentes avec la capacité
[x] Création via creerConcert (un writeBatch : concert, zones et types créés ensemble ou pas du tout)
[] Affiche (sans Storage) :
[] sélection depuis la galerie (@capacitor/camera)
[] compression avant enregistrement (moins de 200 Ko)
[] enregistrement dans le document affiches/{eventId} (champ donnees), séparé du concert pour ne pas alourdir le catalogue
[] règles : lecture publique, écriture par l'organisateur propriétaire, taille limitée
[] image par défaut si aucune affiche (et pour le catalogue au début)


### Travail de la personne B — Catalogue et commandes

[] Catalogue : liste des concerts publiés, triée par date, paginée (index Firestore statut + debut si demandé)
[] Détail du concert : zones, prix, places restantes, état « complet »
[] Écran de choix : zone, type de billet, quantité
[] creerCommande (runTransaction) :
[] vérifie la fenêtre de vente et le statut publié
[] calcule les places disponibles = minimum du stock du type et de la capacité de la zone
[] additionne les quantités si plusieurs lignes visent la même zone
[] incrémente placesReservees sur le type et sur la zone
[] crée la commande avec expireLe et le statut 'paiement_en_attente'
[] limite de 3 commandes en attente par utilisateur (vérifiée par une requête avant la transaction)
[] Règles Firestore de la commande (la vraie protection contre la survente) :
[] billetsVendus et placesReservees ne peuvent être modifiés que dans la même opération qu'une commande (getAfter / existsAfter)
[] placesReservees + billetsVendus ne dépasse jamais quantite (type) ni capacite (zone)
[] une commande se crée avec idUtilisateur == request.auth.uid et le statut 'paiement_en_attente'
[] libererCommandesExpirees : requête des commandes expirées, puis transaction par commande pour libérer placesReservees (type et zone) ; appelée avant creerCommande
[] Test de concurrence : script Node qui lance plusieurs achats simultanés de la dernière place sur l'émulateur

### Point de décision — Mercredi à 13 h

[] Le formulaire est[]il utilisable de bout en bout ? Sinon : bascule sur le seed pour ne pas bloquer B

### Critères de fin

[] Un organisateur crée et publie un concert, et il apparaît dans le catalogue
[] Un brouillon n'apparaît pas dans le catalogue
[] Deux achats simultanés de la dernière place : un seul passe (l'autre reçoit « complet » ou une erreur de contention, jamais de survente)

## 8. Sprint 3 — Jeudi 3 décembre : paiement, QR code et scan


But : le parcours complet fonctionne et l'APK est généré.


### Travail de la personne B — Paiement, QR code et scan (priorité absolue)

[] Écran d'instructions de paiement (numéro, montant, code de commande)
[] soumettreReferencePaiement : saisie de la référence, détection des doublons (requête sur referencePaiement), statut 'validation_en_attente'
[] confirmerPaiement (transaction de l'organisateur) : commande « payée », placesReservees devient billetsVendus (type et zone), création des billets avec jetonQR aléatoire (128 bits, crypto.getRandomValues)
[] rejeterPaiement : rejet avec motif et libération du stock
[] Règles Firestore des billets :
[] création d'un billet réservée à l'organisateur du concert, seulement si la commande passe à 'payée' dans la même opération
[] lecture du billet par son propriétaire, l'organisateur et le contrôleur assigné
[] le contrôleur peut seulement passer un billet de 'valide' à 'utilisé' (champs statut, utiliseLe, utilisePar)
[] « Mes billets » : liste par concert, zone affichée, QR affiché hors ligne (persistance Firestore activée)
[] Écran contrôleur :
[] choix du concert assigné
[] scan caméra (@capacitor[]mlkit/barcode[]scanning)
[] validerBillet (transaction) : billet existe, jeton identique, bon concert, statut, passage à « utilisé »
[] résultat vert (valide), orange (déjà utilisé avec l'heure du premier passage), rouge (invalide ou autre concert)
[] compteur d'entrées
[] journal des scans (scanLogs, écrit par le contrôleur dans la même transaction)

### Travail de la personne A — Validation et modification


[] Écran organisateur « Commandes à valider » (liste, détail, boutons Confirmer et Rejeter qui appellent confirmerPaiement et rejeterPaiement de B ; appelle aussi libererCommandesExpirees à l'ouverture)
[] Modification d'un concert (même formulaire en mode édition) :
[] interdiction de descendre la capacité d'une zone sous billetsVendus + placesReservees
[] interdiction de supprimer une zone ou un type de billet qui a des ventes ou des réservations
[] interdiction de changer la zone d'un type de billet déjà vendu
[] ces contrôles aussi dans les règles Firestore (jamais seulement dans l'interface)
[] Tableau de bord minimal : billets vendus par type, revenus, entrées

### Travail en équipe — Tests de recette

[] 50 achats simultanés de la dernière place d'une zone : un seul réussit (script Node sur l'émulateur)
[] Deux types de billets d'une même zone ne dépassent jamais la capacité de la zone
[] Un billet est refusé au second scan, même depuis 2 téléphones en même temps
[] Un QR modifié ou fabriqué est refusé
[] Un billet du concert A est refusé à l'entrée du concert B
[] Les billets et QR s'affichent sans connexion
[] Un participant ne lit ni les billets ni les commandes d'un autre
[] Un participant ne peut ni créer, ni publier, ni modifier le concert d'un autre
[] Tests de triche sur les règles : un participant ne peut pas modifier billetsVendus ou placesReservees seul, ne peut pas marquer sa commande « payée », ne peut pas se créer un billet, ne peut pas valider un billet
[] Une affiche trop lourde est compressée, un fichier non image est refusé
[] Test sur un Android d'entrée de gamme

### Livraison du jeudi soir

[] Passer VITE_USE_EMULATORS=false, retirer cleartext de la config Capacitor
[] Déployer les règles et les index : firebase deploy []only firestore:rules,firestore:indexes
[] Lancer le seed et les comptes de test sur le vrai projet (clé de compte de service, hors Git)
[] npm run build, npx cap sync, générer l'APK (Android Studio > Build APK)
[] Répéter la démo de bout en bout sur le vrai projet : créer un concert, acheter, valider, recevoir le QR, scanner
[] Supprimer ou changer le mot de passe des comptes de test
[] Rétrospective de 15 min

### Point de décision — Jeudi à 18 h

[] Le scan ne marche pas ? Tout le reste s'arrête. Si la modification n'est pas finie, elle passe en backlog.

### Critères de fin

[] Le parcours complet passe sur un vrai téléphone
[] Les critères de recette ci[]dessus sont verts
[] L'APK est généré

## 9. Vendredi 4 décembre : corrections et bonus


Pas de nouvelle fonctionnalité tant que le parcours n'est pas 100 % vert.


### Priorité : sécuriser la livraison

[] Corriger les bugs restants de jeudi
[] Refaire un passage complet sur téléphone
[] Regénérer l'APK si des corrections sont faites
[] Livraison officielle

### Bonus — Uniquement si les conditions sont remplies


Conditions : parcours complet sur téléphone réel, 50 achats simultanés sans survente, APK généré.

[] Duplication d'un concert (bonus principal, côté client) :
[] bouton « Dupliquer » sur « Mes événements »
[] formulaire prérempli avec zones et types de billets copiés
[] compteurs remis à 0, statut brouillon, dates à ressaisir
[] test : la copie est indépendante de l'original

#### Autres bonus, par ordre de priorité

[] Cloud Messaging : enregistrer le jeton de l'appareil et recevoir une notification de test depuis la console (l'envoi automatique « billet disponible » demanderait un serveur ou une Cloud Function)
[] Filtres du catalogue (genre, ville)
[] Partage du concert par lien (WhatsApp)
[] Recherche manuelle du contrôleur par nom ou code de commande

## 10. Fonctionnalités hors périmètre


Cloud Functions, Storage, signature HMAC des QR, expiration planifiée des commandes, envoi automatique de notifications, connexion Google ou SMS, favoris, gestion d'équipe par l'interface, notifications de rappel, administration complète, mode secours hors ligne du contrôleur, export CSV, schéma de salle, invitations gratuites, vente sur place, paiement automatique, remboursements, version iOS.


## 11. À reporter au prochain sprint

Tout ce qui est dans « Hors périmètre »
Migration des transactions du front vers des Cloud Functions (plan Blaze) pour renforcer la sécurité
Les bonus non traités vendredi
Les bugs non bloquants relevés pendant les tests