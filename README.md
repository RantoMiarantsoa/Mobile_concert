# Mobile_concert

## Démarrer l'application

Depuis la racine du dépôt :

```sh
npm install
npm install --prefix app
npm run dev
```

Les contrôles disponibles depuis la racine sont `npm run typecheck` et
`npm run build`. La configuration Firebase locale se trouve dans `app/.env.local`.

Le socle Android utilise Capacitor : depuis `app/`, `npm run android:add` crée
le projet natif une fois, `npm run android:sync` synchronise le build Web, et
`npm run android:open` l’ouvre dans Android Studio. Le build APK demande Android
Studio avec le SDK Android installé et un JDK 21 configuré (`JAVA_HOME`). Depuis
`app/android/`, `gradlew.bat assembleDebug` produit l’APK de débogage.

## Firebase Emulator Suite (développement local)

Prérequis : JDK 21 pour la version courante de Firebase CLI. Pour le build Android,
installer aussi Android Studio et son SDK Android.

1. `npm install` à la racine (Firebase CLI), `npm install --prefix app` et
   `npm --prefix functions install`.
2. Copier `app/.env.example` vers `app/.env.local`.
3. Terminal 1 : `npm run emulators`.
4. Terminal 2 (PowerShell) :

   ```powershell
   $env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
   $env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
   $env:GCLOUD_PROJECT = "demo-mobile-concert"
   npm run seed
   ```

5. L’UI Emulator Suite est disponible sur `http://127.0.0.1:4000`.

Pour vérifier la réservation concurrente de la dernière place, laisser les
émulateurs Auth, Firestore et Functions lancés, puis exécuter dans un autre
terminal PowerShell :

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:GCLOUD_PROJECT = "demo-mobile-concert"
npm --prefix functions run test:concurrency
```

Le script crée un concert temporaire de test, envoie deux demandes simultanées
et supprime ses données temporaires après vérification.

Pour vérifier aussi qu’une commande expirée libère les stocks une seule fois,
lancer Firestore Emulator :

```powershell
firebase emulators:start --only firestore --project demo-mobile-concert
```

Dans un autre terminal PowerShell :

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:GCLOUD_PROJECT = "demo-mobile-concert"
npm --prefix functions run test:expiration
```

La configuration de l’Emulator Suite inclut Pub/Sub sur le port 8085 pour la
fonction planifiée; son émulateur est téléchargé au premier démarrage complet.

Pour exécuter le parcours Sprint 3, garder Auth, Firestore et Functions
émulateurs lancés, exécuter d’abord le seed (comptes organisateur, participant
et scanner), puis dans un autre terminal PowerShell :

```powershell
$env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080"
$env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099"
$env:GCLOUD_PROJECT = "demo-mobile-concert"
npm --prefix functions run test:sprint3
```

La valeur locale `QR_HMAC_SECRET` se trouve dans `functions/.secret.local`,
ignoré par Git. Pour un vrai projet Firebase, créer le secret dans Secret
Manager (`firebase functions:secrets:set QR_HMAC_SECRET`) avant de déployer les
fonctions. Ne pas réutiliser la valeur de démonstration.

Pour tester les règles, garder les émulateurs lancés et exécuter
`npm --prefix app run test:rules`.

Les comptes de test créés sont `organizer@concert.test`,
`participant@concert.test` et `scanner@concert.test`. Pour réattribuer un rôle
dans un autre terminal PowerShell, définir les mêmes variables d’émulateur, puis
lancer `npm --prefix functions run set-role -- demo-organizer organizer` ou
`npm --prefix functions run set-role -- demo-scanner scanner demo-concert`.

Le seed crée trois comptes fictifs dans Auth Emulator. Mot de passe local de
démonstration : `ConcertDemo!123`. Ne réutiliser ces identifiants qu’avec les
émulateurs. Pour l’émulateur Android virtuel, utiliser `10.0.2.2` comme
`VITE_FIREBASE_EMULATOR_HOST`. Pour un téléphone physique sur le même réseau
Wi-Fi, utiliser l’adresse IP LAN de l’ordinateur et autoriser les ports 4000,
5001, 8080, 9099 et 9199 sur ce réseau de confiance.

Le projet `.firebaserc` est volontairement configuré sur l’identifiant `demo-`
pour éviter de viser par inadvertance un projet Firebase réel. Les scripts de
seed et d’attribution de rôles refusent de fonctionner hors émulateur.
