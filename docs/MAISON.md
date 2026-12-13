# Mode salon, puces et notifications

## Mise en route

Publier ensemble le serveur et le client HTTPS. Installer les dépendances verrouillées, construire le client, exécuter `npx cap sync` dans `server/client`, puis recompiler les applications Android et iOS. Le [guide Coco](COCO.md) explique la configuration du domaine, de Firebase, des certificats et des autorisations. Réouvrir chaque application après installation et activer les notifications dans le profil. Ne jamais placer de clé privée dans le client ou dans une puce.

### Accueil en mode salon

Sur l’accueil, sélectionner **Mode salon · Plein écran**. Les prochaines tâches datées et les soins de Coco et Nono sont classés par date. Les retards sont séparés. Les pages changent toutes les 15 secondes si nécessaire. Les anciennes puces qui ouvrent `/tablet` redirigent vers `/?salon=1`.

Seuls les membres autorisés à écrire peuvent confirmer un repas de Coco. **Quitter** rétablit l’accueil interactif. Ce mode ne verrouille pas le compte. Le plein écran natif et le maintien de l’écran allumé dépendent du navigateur. Pour demander le plein écran natif après une ouverture par lien, quitter puis activer le mode depuis l’accueil.

### Bons d’achat

Dans **Maison → Bons d’achat**, enregistrer une carte cadeau ou un avoir avec son enseigne, son site (facultatif), son montant en euros, son code (facultatif) et son dernier jour de validité. Seuls les administrateurs peuvent ajouter, consulter, modifier et supprimer les bons. Le code et les notes sont chargés à la demande. Les bons utilisés et expirés quittent le total disponible et les urgences.

À J−10, le bon rejoint les urgences des administrateurs. Le mode salon affiche un rappel générique. Seule la personne qui a ajouté le bon reçoit une notification sur ses appareils activés et un email, si elle est toujours administratrice. Ces rappels sont indépendants du réglage des rappels généraux et ne contiennent ni enseigne, ni date, ni montant, ni code. Le serveur vérifie les échéances au démarrage puis toutes les 15 minutes à partir de 8 h dans le fuseau `REMINDER_TIME_ZONE`. Il rattrape les rappels manqués jusqu’au dernier jour inclus. Configurer Firebase comme pour les tâches et renseigner `EMAIL_USER` et `EMAIL_PASS` sur le serveur.

### Puces

1. Avec un compte administrateur, ouvrir Maison → Puces NFC → Nouvelle puce.
2. Choisir les actions, les horaires du foyer (début inclus, fin exclue), un délai anti-doublon commun et éventuellement des membres. Sans sélection, tous les membres autorisés à modifier le foyer peuvent exécuter la puce.
3. Copier l’URL produite et écrire un enregistrement URI NDEF, par exemple `https://home-application.onrender.com/nfc/<identifiant>` en remplaçant le modèle par l’URL complète copiée. Les associations Android et iOS couvrent /nfc/ en plus de /taco/nfc. Sur iPhone, toucher la bannière du scan.
4. Modifier les actions ou désactiver la puce depuis Maison. Son URL reste stable. Les dix derniers scans acceptés sont horodatés. Supprimer la puce invalide son lien. L’ancienne URL fixe de Coco continue à fonctionner indépendamment de ce gestionnaire.

Exemples utiles : une puce pour ajouter du lait dans un panier familial existant et ouvrir les courses, une puce pour lancer un minuteur de lessive. Le minuteur est local à l’appareil. Sans notifications natives autorisées, garder l’onglet ouvert jusqu’à la fin du minuteur. Les actions d’une même puce sont exécutées séparément. Un article déjà présent et non coché ne sera pas ajouté deux fois.

Le lien ne contient aucun jeton de connexion. Il peut aussi être ouvert manuellement et ne garantit pas la présence physique de la puce. La lecture de l’URL ne modifie pas la base. L’application connectée envoie une requête authentifiée. Si la connexion est nécessaire, l’action expire au bout de deux minutes.

### Notifications interactives

- Coco propose **Repas donné** et **Dans 15 min**. Le serveur rattache chaque action à la validation du jour et du créneau de l’alerte. Le rappel différé ne concerne que l’appareil qui le demande. Le serveur le vérifie chaque minute et l’annule si le repas est confirmé ou si la journée a changé.
- Sur Android et iOS, les tâches datées proposent **Terminer** et **Demain** aux personnes habilitées. Une tâche déjà modifiée doit être relue. Les tâches récurrentes utilisent la logique habituelle de progression.
- Les actions ouvrent l’application ou la page web pour vérifier la session. Selon le système, développer la notification ou effectuer un appui long pour voir les boutons. Sur un navigateur sans boutons, toucher la notification ouvre Coco.

## Recette sur appareils

Scanner une puce deux fois de suite et vérifier le délai. Essayer une puce désactivée et une puce réservée à un autre compte. Sur l’environnement de test, vérifier les boutons des notifications avec l’application ouverte puis fermée et confirmer le repas depuis l’autre téléphone avant la relance. Vérifier également la sortie du mode salon.
