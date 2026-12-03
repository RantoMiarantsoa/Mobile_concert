# To-do par sprint : application de billetterie de concerts

Équipe : 2 personnes · Période : mardi 1er décembre → vendredi 4 décembre 2026
Livraison cible : **jeudi 3 au soir** · Vendredi 4 = marge de sécurité et bonus

## Rôles

| | Personne A : Organisateur et front | Personne B : Achat, QR et scan |
| --- | --- | --- |
| Zone | Création et modification de concert, upload d'affiche, « Mes événements » | Catalogue, `createOrder`, paiement, QR, scan |
| Cloud Functions | aucune ou très peu | `createOrder`, `expireOrders`, `submitPaymentRef`, `confirmPayment`, `rejectPayment`, `validateTicket` |

## Parcours à livrer

**Créer un concert → l'acheter → recevoir le QR → se faire scanner à l'entrée.**

## Règles du sprint

- Point quotidien de 10 min le matin : fait hier, prévu aujourd'hui, blocages.
- Une seule tâche « En cours » par personne.
- Un item est **fini** seulement s'il marche sur un vrai téléphone.
- Pas de nouvelle fonctionnalité le dernier jour.
- Repli mercredi 13 h : si le formulaire de concert n'est pas utilisable, on bascule sur le script de seed.
- Repli jeudi 18 h : si le scan ne marche pas, on arrête tout le reste pour le finir.

---

## Sprint 1 : mardi 1er décembre, socle

**But : les deux personnes sont connectées sur un téléphone, avec les rôles et le modèle de données en place.**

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

---

## Sprint 2 : mercredi 2 décembre, concert et achat

**But : un organisateur crée un concert avec une affiche, et un participant peut commander sans survente.**

### Personne A : création de concert
- [ ] Écran « Mes événements » (liste des concerts de l'organisateur)
- [ ] Formulaire du concert : titre, genre, lieu (nom, ville), date, ouverture des portes, heure de début
- [ ] Ajout dynamique des **zones** (nom, capacité, couleur) ; zone « Général » créée par défaut si aucune
- [ ] Ajout dynamique des **types de billets** (nom, prix, quantité, zone, limite par commande, dates de vente)
- [ ] Saisie des **instructions de paiement** (opérateur, numéro, titulaire)
- [ ] Validations :
  - [ ] au moins une zone
  - [ ] capacité supérieure à 0
  - [ ] chaque type de billet rattaché à une zone
  - [ ] quantités cohérentes avec la capacité
- [ ] Statut brouillon puis bouton **Publier** (bloqué sans le claim organisateur)
- [ ] **Upload de l'affiche** :
  - [ ] sélection depuis la galerie (`@capacitor/camera`)
  - [ ] compression avant envoi (moins de 300 Ko)
  - [ ] envoi vers Storage `posters/{eventId}` et enregistrement de `posterUrl`
  - [ ] règles Storage : lecture publique, écriture organisateur propriétaire, image uniquement
  - [ ] image par défaut si aucune affiche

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

### Repli mercredi 13 h
- [ ] Le formulaire est-il utilisable de bout en bout ? Sinon : bascule sur le seed pour ne pas bloquer B

### Fini quand
- [ ] Un organisateur crée, publie un concert avec affiche, et il apparaît dans le catalogue
- [x] Un brouillon n'apparaît pas dans le catalogue (requête filtrée sur `status == 'publié'`)
- [x] Deux achats simultanés de la dernière place : un seul passe (vérifié sur émulateur)

---

## Sprint 3 : jeudi 3 décembre, paiement, QR, scan, modification

**But : le parcours complet fonctionne et l'APK est généré.**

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

### Personne A : validation des commandes et modification
- [ ] Écran organisateur **« Commandes à valider »** (liste, détail, boutons Confirmer et Rejeter qui appellent les fonctions de B)
- [ ] **Modification d'un concert** (même formulaire en mode édition) :
  - [ ] interdiction de descendre la capacité d'une zone sous `sold + reserved`
  - [ ] interdiction de supprimer une zone ou un type de billet qui a des ventes ou des réservations
  - [ ] interdiction de changer la zone d'un type de billet déjà vendu
  - [ ] ces contrôles aussi dans les règles Firestore (jamais seulement dans l'interface)
- [ ] Tableau de bord minimal : billets vendus par type, revenus, entrées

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

### Livraison (soir)
- [ ] Générer l'APK
- [ ] Répéter la démo de bout en bout : créer un concert, acheter, valider, recevoir le QR, scanner
- [ ] Rétrospective de 15 min

### Repli jeudi 18 h
- [ ] Le scan ne marche pas ? Tout le reste s'arrête. Si la modification n'est pas finie, elle passe en backlog.

### Fini quand
- [ ] Le parcours complet passe sur un vrai téléphone
- [ ] Les critères de recette ci-dessus sont verts
- [ ] L'APK est généré

---

## Vendredi 4 décembre : marge et bonus

**Pas de nouvelle fonctionnalité tant que le parcours n'est pas 100 % vert.**

### Marge (en premier)
- [ ] Corriger les bugs restants de jeudi
- [ ] Refaire un passage complet sur téléphone
- [ ] Regénérer l'APK si des corrections sont faites
- [ ] Livraison officielle

### Bonus (seulement si les trois conditions sont validées)

Conditions : parcours complet sur téléphone réel, 50 achats simultanés sans survente, APK généré.

- [ ] **Duplication d'un concert** (bonus principal, côté client, sans Cloud Function) :
  - [ ] bouton « Dupliquer » sur « Mes événements »
  - [ ] formulaire prérempli avec zones et types de billets copiés
  - [ ] compteurs remis à 0, statut brouillon, dates à ressaisir
  - [ ] test : la copie est indépendante de l'original

### Autres bonus, dans cet ordre
1. [ ] Notification « billet disponible » (F-NOT-01)
2. [ ] Filtres du catalogue (genre, ville)
3. [ ] Partage du concert par lien (WhatsApp)
4. [ ] Recherche manuelle du contrôleur par nom ou code de commande

---

## Hors périmètre de cette livraison

Connexion Google ou SMS, favoris, gestion d'équipe par l'interface, notifications de rappel, administration complète, mode secours hors ligne du contrôleur, export CSV, schéma de salle, invitations gratuites, vente sur place, paiement automatique, remboursements, version iOS.

## Backlog du prochain sprint

- Tout ce qui est dans « Hors périmètre »
- Les bonus non traités vendredi
- Les bugs non bloquants relevés pendant les tests
