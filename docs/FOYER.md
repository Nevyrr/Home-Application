# Tableau de bord du foyer

## Fonctionnalités

- Accueil : ajout rapide d’une tâche, d’un article ou d’un biberon ; terminer une tâche ou la reporter à demain ; choisir les cartes et leur ordre sur cet appareil.
- Navigation : Accueil, Courses, Tâches, Maison et Famille. Les anciennes adresses `/taco` et `/nono` restent accessibles depuis Famille.
- Routines : répétition quotidienne, hebdomadaire ou mensuelle. Terminer une routine enregistre un passage et programme la prochaine échéance future. Les dates manquées sont sautées. Les mois courts conservent le jour d’ancrage (31 janvier → fin février → 31 mars). L’historique conserve les 100 derniers passages, dont les cinq plus récents sont affichés dans la carte.
- Rappels : les tâches avec une échéance sont éligibles même sans montant. L’email se règle dans le profil ; les notifications locales se règlent séparément sur chaque téléphone natif et sont désactivées par défaut. Les modifications reçues pendant l’utilisation de l’application reprogramment les notifications.
- Maison : affiche les routines et l’état non connecté de Home Assistant. Aucune commande domotique et aucune collecte d’état d’appareil ne sont implémentées à ce stade.
- Aucun nouveau stockage de documents ou de fichiers n’est ajouté.

## Synchronisation

`GET /api/household/events` ouvre un flux SSE protégé par le même jeton que les autres API, envoyé dans l’en-tête Authorization. Les événements ne contiennent aucune donnée personnelle : ils identifient uniquement le module à recharger. Une modification réussie des courses, des tâches ou des carnets déclenche un événement. Les erreurs ne sont pas diffusées.

Les lectures ont un budget séparé de 600 requêtes par adresse IP sur 15 minutes pour permettre la synchronisation de plusieurs appareils. Le budget existant des écritures et connexions reste à 100 requêtes sur 15 minutes, indépendamment des lectures.

Le client se reconnecte avec un délai progressif en cas d’interruption et à son retour au premier plan. La connexion est renouvelée toutes les cinq minutes pour vérifier de nouveau la session. Le proxy doit laisser passer les flux SSE sans mise en tampon. Il n’y a pas de mode hors connexion pour les modifications.

Cette diffusion fonctionne pour **un seul processus serveur**, comme l’application actuelle. Plusieurs instances nécessiteraient un bus partagé (par exemple Redis Pub/Sub) avant de garantir la diffusion entre instances. Le modèle reste celui d’un foyer partagé unique.

Les actions rapides de tâche utilisent `PATCH /api/reminder-posts/:id/action` avec `action` (`complete` ou `postpone`) et `expectedUpdatedAt`. Une version périmée renvoie 409, évitant de terminer deux occurrences en cas de double validation. Les droits existants sont conservés : seul l’auteur ou un administrateur peut modifier la tâche.

## Validation

Les tests couvrent les récurrences, les fins de mois, le fuseau du foyer, les validations simultanées, les droits sur les actions et la diffusion des événements à deux connexions. Les tests de notification utilisent un faux périphérique Capacitor. Le rendu de l’accueil, de Maison et de Famille a été contrôlé avec des données fictives dans un aperçu isolé.

Les notifications doivent encore être vérifiées sur un téléphone réel et la domotique raccordée à une passerelle réelle. L’envoi des emails exige une configuration SMTP fonctionnelle.
