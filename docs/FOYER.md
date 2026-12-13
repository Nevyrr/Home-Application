# Tableau de bord du foyer

## Fonctionnalités

- Accueil : ajout rapide d’une tâche, d’un article ou d’un biberon ; terminer une tâche ou la reporter à demain ; choisir les cartes et leur ordre sur cet appareil.
- Navigation : Accueil, Courses, Tâches, Maison et Famille. Les anciennes adresses `/taco` et `/nono` restent accessibles depuis Famille.
- Routines : répétition quotidienne, hebdomadaire ou mensuelle. Terminer une routine enregistre un passage et programme la prochaine échéance future. Les dates manquées sont sautées. Les mois courts conservent le jour d’ancrage (31 janvier → fin février → 31 mars). L’historique conserve les 100 derniers passages, dont les cinq plus récents sont affichés dans la carte.
- Rappels : les tâches avec une échéance sont éligibles même sans montant. L’email se règle dans le profil ; les notifications locales se règlent séparément sur chaque téléphone natif et sont désactivées par défaut. Les modifications reçues pendant l’utilisation de l’application reprogramment les notifications.
- Maison : affiche les routines et l’état non connecté de Home Assistant. Aucune commande domotique et aucune collecte d’état d’appareil ne sont implémentées à ce stade.
- Aucun nouveau stockage de documents ou de fichiers n’est ajouté.

## Enfants et corvées

Ouvrir **Famille → Enfants**. Tous les comptes connectés voient la même répartition, avec la ligne du compte courant en évidence et le détail du prochain tour. Il n’y a ni case à cocher ni suivi des réalisations.

### Configuration du planning

1. Depuis le compte responsable, choisir **Créer le planning** ou **Modifier le planning**.
2. Choisir la date de départ et la durée commune de chaque tour, de 1 à 365 jours. La valeur initiale est de 7 jours.
3. Sélectionner les comptes du foyer dans l’ordre de passage. La flèche remonte une personne dans la liste.
4. Coller les corvées, une par ligne, puis choisir **Ajouter et régler les poids**. Attribuer une charge de 1 à 5 à chaque corvée, en tenant compte de sa fréquence sur la période. Les lignes ajoutées sans réglage ont un poids de 1.
5. Enregistrer le planning. La répartition est recalculée pour toute la liste à partir de la date de départ. Le changement peut donc modifier les affectations du tour en cours.

### Répartition

Le [calcul](../server/utils/chores.ts) attribue au plus une corvée d’écart entre les personnes. Il commence par les charges les plus lourdes, puis cherche des échanges qui rapprochent les poids totaux sans changer les quantités. Il ne garantit pas l’optimum mathématique pour toutes les listes.

| Participant | Exemple de premier tour | Poids | Tour suivant |
| --- | --- | --- | --- |
| Alex | Mettre la table (3), trier les chaussettes (1) | 4 | Arroser les plantes, nourrir Coco |
| Camille | Vider le lave-vaisselle (3), sortir les poubelles (1) | 4 | Mettre la table, trier les chaussettes |
| Lou | Arroser les plantes (2), nourrir Coco (2) | 4 | Vider le lave-vaisselle, sortir les poubelles |

Tous les lots changent de personne ensemble à minuit dans le fuseau du foyer (`REMINDER_TIME_ZONE`, Europe/Budapest par défaut). Le dernier lot revient à la première personne. À planning constant, chacun reçoit chaque corvée une fois sur un cycle complet. S’il y a plus de personnes que de corvées, les tours de repos circulent aussi.

### Droits et stockage

- **Responsable** — Un seul compte administrateur peut gérer le planning. Si le foyer a un seul admin, le premier enregistrement mémorise son identifiant, même si les listes sont ensuite vidées.
- **Plusieurs admins avant la première création** — La gestion reste verrouillée. Ouvrir Enfants avec le compte voulu, relever son identifiant affiché et définir `CHORES_ADMIN_ID` dans l’environnement du serveur, puis redémarrer le service. Cette variable est prioritaire et permet également un transfert explicite. L’identifiant doit correspondre à un administrateur actif. Une adresse e-mail ne convient pas.
- **Autres comptes** — Le tableau complet est en lecture seule, y compris pour un deuxième administrateur. Seul le responsable reçoit la liste de tous les comptes disponibles dans l’éditeur. Les comptes supprimés sont ignorés dans la rotation.

Le [serveur](../server/routes/ChoresRoutes.ts) conserve le [planning](../server/models/ChoreBoard.ts) dans MongoDB. À la lecture de l’ancien format, les listes de participants sont fusionnées, les titres conservés et les poids initialisés à 1. La première date de la liste sert de départ, avec un tour de 7 jours. L’ancienne cadence par corvée et les validations sont abandonnées. Seul un enregistrement du responsable écrit le nouveau format.

L’écran s’actualise sur événement du foyer, au retour au premier plan et toutes les minutes lorsqu’il est visible. Une modification concurrente renvoie une erreur 409 pour éviter d’écraser la version la plus récente. Si un formulaire est resté ouvert, le fermer puis le rouvrir.

## Synchronisation

`GET /api/household/events` ouvre un flux SSE protégé par le même jeton que les autres API, envoyé dans l’en-tête Authorization. Les événements ne contiennent aucune donnée personnelle : ils identifient uniquement le module à recharger. Une modification réussie des courses, des tâches ou des carnets déclenche un événement. Les erreurs ne sont pas diffusées.

Les lectures ont un budget séparé de 600 requêtes par adresse IP sur 15 minutes pour permettre la synchronisation de plusieurs appareils. Le budget existant des écritures et connexions reste à 100 requêtes sur 15 minutes, indépendamment des lectures.

Le client se reconnecte avec un délai progressif en cas d’interruption et à son retour au premier plan. La connexion est renouvelée toutes les cinq minutes pour vérifier de nouveau la session. Le proxy doit laisser passer les flux SSE sans mise en tampon. Il n’y a pas de mode hors connexion pour les modifications.

Cette diffusion fonctionne pour **un seul processus serveur**, comme l’application actuelle. Plusieurs instances nécessiteraient un bus partagé (par exemple Redis Pub/Sub) avant de garantir la diffusion entre instances. Le modèle reste celui d’un foyer partagé unique.

Les actions rapides de tâche utilisent `PATCH /api/reminder-posts/:id/action` avec `action` (`complete` ou `postpone`) et `expectedUpdatedAt`. Une version périmée renvoie 409, évitant de terminer deux occurrences en cas de double validation. Les droits existants sont conservés : seul l’auteur ou un administrateur peut modifier la tâche.

## Validation

Les tests couvrent les récurrences, les fins de mois, le fuseau du foyer, les validations simultanées, les droits sur les actions et la diffusion des événements à deux connexions. Les tests de notification utilisent un faux périphérique Capacitor. Le rendu de l’accueil, de Maison et de Famille a été contrôlé avec des données fictives dans un aperçu isolé.

Les notifications doivent encore être vérifiées sur un téléphone réel et la domotique raccordée à une passerelle réelle. L’envoi des emails exige une configuration SMTP fonctionnelle.
