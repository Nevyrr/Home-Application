# 🏡 Home Application

[Guide du mode salon, des puces NFC et des notifications](docs/MAISON.md)

[Journal du projet, vérifications et prochaines fonctionnalités](JOURNAL.md)

A **personal home management web application** built with the **MERN stack** (MongoDB, Express.js, React, Node.js).  
It helps you **organize your daily life** by managing tasks, shopping, and health tracking for Coco and Nono.

---

## ✨ Features

- **🛒 Shopping List**  
  Add, edit, and check items for your daily and weekly shopping.

- **✅ Tasks & Reminders**
  Organize household tasks and track their due dates.

- **Enfants · Corvées**
  Depuis Famille, consulter les tours de tous les participants. Le responsable définit une liste commune, des poids et une cadence de rotation. Voir les [règles de répartition](docs/FOYER.md#enfants-et-corvées).

- **💉 Pet Vaccine Tracking**  
  Track care dates and automatically calculate the next reminder from the configured interval.

- **👶 Nono Tracking**
  Record weight measurements and follow health appointments, care and notes.

- **📱 Responsive UI**  
  Works on desktop, tablet, and mobile.

---

## 🚀 Tech Stack

**Frontend:**  
- React  
- Vite + TypeScript
- Tailwind CSS

**Backend:**  
- Node.js  
- Express.js  

**Database:**  
- MongoDB + Mongoose  

**Others:**  
- Authenticated Fetch API calls
- JSON Web Token (JWT) and Google sign-in

---

## 📦 Installation

Le projet recommande **Node.js 24 LTS** (version exacte dans `.node-version`) et
**npm 12.2.3**. Node 26 et les versions plus récentes sont aussi acceptés. Avec
Node 24, active cette version avec ton gestionnaire de versions, puis installe npm
avec `npm install --global npm@12.2.3`. Les fichiers du projet ne changent pas
automatiquement la version de Node installée sur le poste ou l'hébergement.

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/home-application.git
   cd home-application
   ```

2. **Install all dependencies**  
   ```bash
   npm run install:all
   ```
   
   Ou manuellement :
   ```bash
   npm install
   cd server && npm install
   cd client && npm install
   ```

3. **Configure environment variables**  
   Create a `.env` file in the `server` folder with:  
   
   **Variables obligatoires :**
   ```env
   # Connexion MongoDB (obligatoire)
   # Format local : mongodb://localhost:27017
   # Format MongoDB Atlas : mongodb+srv://username:password@cluster.mongodb.net
   DB_URI=mongodb://localhost:27017
   
   # Clé secrète JWT (obligatoire)
   # Utilisez une clé longue et aléatoire en production (minimum 32 caractères obligatoire)
   # Vous pouvez générer une clé avec : openssl rand -base64 32
   SECRET=votre_cle_secrete_jwt_tres_longue_et_aleatoire_ici
   
   # En production, choisir un code indépendant de SECRET de 16 caractères minimum.
   # Code d'invitation requis pour créer un compte par email/mot de passe (obligatoire pour
   # autoriser l'inscription : sans cette variable, la création de compte est désactivée).
   # Note : la connexion Google ne crée jamais de nouveau compte, elle ne fait que connecter
   # un compte déjà existant. Seule l'inscription email/mot de passe passe par ce code.
   # Partagez ce code uniquement avec les personnes que vous invitez dans le foyer.
   REGISTRATION_CODE=un_code_secret_a_partager_avec_ta_famille
   ```
   
   **Variables optionnelles :**
   ```env
   # Port du serveur backend (défaut: 4000)
   PORT=4000
   
   # Environnement (défaut: development)
   NODE_ENV=development

   # Fuseau familial des rappels et des repas (défaut Europe/Paris)
   REMINDER_TIME_ZONE=Europe/Paris
   
   # URL du frontend pour CORS en production
   FRONTEND_URL=http://localhost:5173
   
   # Email pour l'envoi de rappels (optionnel)
   # Pour Gmail, créez un "Mot de passe d'application" dans les paramètres Google
   EMAIL_USER=votre_email@gmail.com
   EMAIL_PASS=votre_mot_de_passe_application
   
   # Les destinataires des rappels sont les comptes ayant active les notifications

   # Cle API Anthropic pour l'assistant IA de liste de courses (optionnel)
   # Sans cette cle, cliquer sur "Generer avec l'IA" dans l'onglet Courses renvoie une erreur explicite
   ANTHROPIC_API_KEY=sk-ant-...
   ```
   
   **Exemple complet minimal :**
   ```env
   DB_URI=mongodb://localhost:27017
   SECRET=ma_super_cle_secrete_123456789_abcdefghijklmnopqrstuvwxyz
   PORT=4000
   ```
   
   Consulter le [guide de sécurité et de déploiement](docs/SECURITE.md) avant la mise en production.

4. **Run the application**  
   
   **Option 1 : Lancer les deux serveurs en une seule commande** (recommandé)
   ```bash
   npm run dev
   ```
   
   **Option 2 : Lancer séparément**
   ```bash
   # Terminal 1 - Backend
   npm run server
   
   # Terminal 2 - Frontend
   npm run client
   ```

5. **Accéder à l'application**  
   - Frontend : **http://localhost:5173** (ou le port affiché dans le terminal)
   - Backend API : **http://localhost:4000**

---

## Vérifications du projet

Le workflow GitHub Actions `Checks` vérifie chaque push et chaque pull request
sur Ubuntu et Windows. Les tests tournent en UTC sur Ubuntu et dans le fuseau
`America/New_York` sur Windows pour détecter les décalages de date. Chaque audit
npm a sa propre étape. Une erreur sur un système laisse l’autre terminer.
Ce workflow ne déclenche pas lui-même de déploiement sur Render.

Après l'installation des dépendances, depuis la racine :

```bash
npm run lint   # Analyse statique du client, du serveur et des scripts avec Oxlint
npm run check  # Vérification TypeScript du serveur et de l'interface
npm test       # Tests des échéances, dates et notifications
npm run build  # Compilation du serveur et de l'interface
npm run audit:all # Audit des trois arbres de dépendances, outils inclus
npm run verify # Tous les contrôles ci-dessus
```

Le script `prebuild` réinstalle les dépendances du serveur et du client depuis
leurs fichiers `package-lock.json`, y compris les outils TypeScript et Vite. Cela rend
le build reproductible sur Render même lorsque le service restaure un ancien cache et
exécute uniquement `npm run build` depuis `server/`.

Pour une installation reproductible depuis les trois lockfiles : `npm run ci:install`.
La CI exécute ces contrôles sur Windows et Linux. Dependabot propose les mises à jour
chaque semaine ; les versions majeures doivent être migrées et testées séparément.
Avec npm 12, seul le script d'installation d'esbuild est autorisé, pour la version
explicitement indiquée dans chaque manifeste. Réexaminer cette autorisation lors de sa mise à jour.

Le [compte rendu de migration](docs/MISE_A_JOUR_2026-09-20.md) précise les versions,
les changements de compatibilité et les limites de validation.

## 📱 Application mobile (Android / iPhone)

Le même projet produit aussi une app native Android et iOS via **Capacitor** : le build web (`server/client/dist`) est embarqué dans une coquille native, sans dupliquer le code. Tout se passe dans `server/client/`.

### Prérequis

- **Android** : [Android Studio](https://developer.android.com/studio) **Otter 2025.2.1 ou plus récent**, **JDK 21**, **SDK Android 36** et une WebView à jour. Cette version d'Android Studio est nécessaire pour ouvrir un projet utilisant AGP 8.13.2 ; Gradle 8.14.5 reste dans la branche compatible avec Capacitor 8. Fonctionne sur Windows/macOS/Linux.
- **iOS** : un **Mac** avec [Xcode](https://apps.apple.com/app/xcode/id497799835) installé — impossible de compiler/tester la version iPhone depuis Windows. Le dossier `ios/` peut être généré depuis Windows, mais il faudra l'ouvrir sur un Mac pour la suite.
- Un compte développeur [Google Play Console](https://play.google.com/console) (payant, une fois) et/ou [Apple Developer](https://developer.apple.com/programs/) (payant, annuel) pour publier sur les stores.

L'application iOS demande maintenant **iOS 16.4 minimum**, pour les fonctionnalités
CSS utilisées par Tailwind 4. Sur le web : Safari 16.4+, Chrome/Edge 111+ et Firefox 128+.
Le bundle local utilise `https://localhost` sur Android et `capacitor://localhost` sur iOS.

### Construire et synchroniser

Depuis `server/client/` :

```bash
npm run cap:sync      # build web (vite build) + copie dans android/ et ios/
npm run cap:android   # build + ouvre le projet dans Android Studio
npm run cap:ios       # build + ouvre le projet dans Xcode (Mac uniquement)
```

Relance `npm run cap:sync` après chaque changement de code avant de rebuild l'app native. `android/` et `ios/` sont versionnés dans git (ce sont des projets natifs à part entière, pas juste du cache) ; seuls leurs artefacts de build (`.gradle`, `build/`, `Pods/`, `local.properties`, les clés de signature `.jks`/`.keystore`/`keystore.properties`...) sont ignorés.

### Distribution Android sans Play Store (sideload)

La première fois, mets Android Studio à jour vers **Otter 2025.2.1 ou plus récent**, puis ouvre son gestionnaire de SDK et installe
**Android SDK Platform 36**. Utilise également
du **JDK 21**, ou installe un JDK 21 séparément et renseigne `JAVA_HOME`. Vérifie
ensuite dans un nouveau terminal :

```bash
node --version  # doit afficher v24.x ou une version plus récente
java -version   # doit afficher 21 ou plus
```

Le fichier `server/client/.env.production` doit aussi contenir l'adresse HTTPS
de l'API utilisée par le téléphone :

```env
VITE_API_BASE_URL=https://ton-domaine-de-production.com
```

Pour créer depuis la racine un APK de test signé automatiquement et directement
installable sur ton téléphone :

```bash
npm run android:apk
```

Le script vérifie Node 24 ou plus récent, Java 21, le SDK Android 36 et la configuration de l'API.
Il compile l'interface, synchronise uniquement Android, construit l'application puis
copie le résultat dans :

```text
build/android/DavinHub-debug.apk
```

Envoie ce fichier sur ton téléphone par câble, Drive ou email, puis ouvre-le. Android
peut demander d'autoriser temporairement l'installation d'applications inconnues pour
l'application qui ouvre l'APK. Une ancienne installation signée avec une autre clé doit
être désinstallée avant d'installer cet APK de test.

Pour produire une version signée durablement, destinée à être distribuée ou mise à jour
sans réinstallation :

```bash
npm run android:apk:release
```

Elle est copiée vers `build/android/DavinHub-release.apk`. Cette commande exige la
configuration de signature ci-dessous. Les mêmes commandes sont aussi disponibles
depuis `server/client/` sous les noms `npm run android:apk` et `npm run android:release`.

La signature est configurée via `android/keystore.properties` (jamais commité — voir `keystore.properties.example` pour le modèle). **Le mot de passe de cette clé ne se régénère pas** : perds-le et tu ne pourras plus republier de mise à jour sous la même identité (il faudrait redésinstaller l'app sur chaque téléphone). Garde-le dans un gestionnaire de mots de passe, pas juste dans ce fichier.

### Pointer l'app mobile vers ton backend déployé

Le site web utilise des chemins relatifs (`/api/...`) car il est servi par le même serveur que l'API. L'app mobile, elle, est chargée depuis le bundle embarqué (`https://localhost`) et doit connaître l'URL complète de ton backend en ligne. Avant de builder pour mobile, crée `server/client/.env.production` (ou passe la variable au moment du build) :

```env
VITE_API_BASE_URL=https://ton-domaine-de-production.com
```

Sans cette variable, l'app mobile tenterait d'appeler l'API sur son propre bundle local et échouerait. Le CORS backend autorise déjà les origines Capacitor (`https://localhost`, `capacitor://localhost`) en plus du site web.

### Identité de l'app

- **App ID** : `com.davinhub.app` (dans `capacitor.config.ts`) — **à figer avant la première publication** sur les stores : le changer après coup revient à publier une toute nouvelle app (perte des avis, des installs, etc.).
- **Nom / icône / écran de démarrage** : définis dans `capacitor.config.ts` et générés depuis `server/client/resources/icon.png` (+ `splash.png` / `splash-dark.png`). Pour les régénérer après avoir changé le logo :
  ```bash
  npx capacitor-assets generate
  ```

### Limitation connue : connexion Google

Le bouton "Connexion avec Google" utilise le SDK web de Google (Google Identity Services), que Google restreint dans les WebView embarquées (comme celle de Capacitor) — il peut refuser de s'ouvrir sur mobile. La connexion par email/mot de passe fonctionne normalement partout. Corriger ça proprement demanderait un plugin Capacitor dédié (ex. `@codetrix-studio/capacitor-google-auth`) avec sa propre configuration OAuth par plateforme dans Google Cloud Console — pas encore mis en place.

### Live reload en dev (optionnel)

Pour recharger l'app native en direct depuis le serveur Vite pendant le développement, au lieu de rebuild à chaque fois :

```bash
CAP_SERVER_URL=http://<ton-ip-locale>:5173 npx cap run android
```

(remplace par ton IP locale, pas `localhost`, pour que le téléphone/l'émulateur puisse l'atteindre)

---

## 🛠️ Future Improvements  
- ✅ Push notifications for reminders

---

## 👨‍💻 Author

**Clément Davin**
