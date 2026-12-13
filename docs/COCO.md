# Repas de Coco

Écrire un seul enregistrement URI NDEF sur le tag, sans secret ni paramètre.

`https://home-application.onrender.com/taco/nfc`

Le domaine correspond au build de production. Si le domaine change, mettre à jour le tag, VITE_API_BASE_URL, le manifeste Android, App.entitlements et useHouseActions.ts.

## Mise en service

1. Déployer le serveur et le client sur ce domaine HTTPS. Définir FRONTEND_URL=https://home-application.onrender.com et REMINDER_TIME_ZONE=Europe/Paris. Garder une instance active en permanence pour les tâches planifiées et le flux SSE du foyer. Au redémarrage, le serveur vérifie les échéances déjà passées du jour.
2. Sur le serveur, renseigner ANDROID_SHA256 avec l’empreinte SHA-256 du certificat qui signe l’application installée (octets séparés par des deux-points, plusieurs empreintes séparées par une virgule). Pour Google Play, utiliser le certificat de signature de l’application. Définir APPLE_TEAM_ID avec l’identifiant d’équipe Apple correspondant au préfixe de l’application.
3. Vérifier que [assetlinks.json](https://home-application.onrender.com/.well-known/assetlinks.json) et [apple-app-site-association](https://home-application.onrender.com/.well-known/apple-app-site-association) renvoient du JSON non vide avec les identifiants attendus, sans redirection. Les liens vérifiés utilisent com.davinhub.app sur les deux plateformes. Voir le [guide Capacitor](https://capacitorjs.com/docs/guides/deep-links).
4. Créer les applications Android, iOS et web dans le même projet Firebase. Activer Firebase Cloud Messaging et monter le fichier JSON du compte de service côté serveur uniquement. Définir GOOGLE_APPLICATION_CREDENTIALS avec son chemin absolu. Sans cette variable les envois sont désactivés. Ne jamais placer la clé privée dans le client ou dans Git.
5. Pour Android, placer google-services.json dans server/client/android/app. Activer le NFC et l’ouverture des liens compatibles dans les paramètres de l’application.
6. Sur Mac, ajouter GoogleService-Info.plist à la cible App dans Xcode. Activer Associated Domains avec `applinks:home-application.onrender.com` et Push Notifications dans Signing & Capabilities. Vérifier les profils de signature et charger la clé APNs dans [Firebase](https://firebase.google.com/docs/cloud-messaging/ios/get-started). Sur un iPhone compatible, toucher la bannière du scan pour ouvrir le lien.
7. Pour le web, définir VITE_FIREBASE_CONFIG avec l’objet de configuration web Firebase sérialisé en JSON et VITE_FIREBASE_VAPID_KEY avec la clé publique Web Push au moment du build. Voir [FCM Web](https://firebase.google.com/docs/cloud-messaging/js/client).
8. Dans server/client, exécuter `npm run build` puis `npx cap sync`. Compiler et installer les nouvelles versions mobiles après publication des fichiers d’association. Chaque membre doit activer les notifications dans son profil sur chaque appareil et accorder la permission système.

## Vérification

- Utiliser un compte ayant le droit de modification. Un compte en lecture seule peut consulter les repas et recevoir les alertes. L’application partage un foyer unique entre les comptes enregistrés.
- Tester sur deux téléphones, application fermée puis ouverte. Le premier scan pendant le créneau confirme le repas, le second affiche le doublon. Le navigateur prend le relais sans application. Si la connexion est nécessaire, le scan expire après deux minutes.
- Un GET seul ne valide rien. Le client connecté envoie un POST authentifié. Une ouverture directe dans un navigateur connecté peut donc avoir le même effet qu’un scan. Le lien ne prouve pas une présence physique.
- Les créneaux NFC incluent 6 h et 18 h et excluent 12 h et 22 h. Le bouton manuel reste disponible après l’échéance jusqu’à minuit pour une confirmation tardive. La journée suivante utilise de nouveaux documents MongoDB.
- Les rappels sont réservés en base avant l’envoi. Ce choix évite une nouvelle tentative après redémarrage, y compris si une panne interrompt l’envoi. Contrôler les erreurs de livraison dans les journaux.
- Lancer `npm test` à la racine. Le premier lancement télécharge MongoDB pour les tests isolés. Aucun push réel n’est envoyé par les tests.
