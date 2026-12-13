# Home Application · Journal du projet

**21 décembre 2026 · Modifications locales, sans commit ni déploiement.** La révision de départ sur `main` est [`4bbfe3a`](https://github.com/Nevyrr/Home-Application/commit/4bbfe3a). Le déploiement Render reste à vérifier.

[Historique](#historique) · [Vérifications restantes](#vérifications-restantes) · [Idées de fonctionnalités](#idées-de-fonctionnalités) · [Documentation du foyer](docs/FOYER.md)

## Historique

### 21 décembre 2026 — Affichage compact sur ordinateur

- La navigation et les cartes partagent une largeur maximale centrée. Avec les réglages par défaut et une souris, la zone visible mesure au maximum 1 095 px. Les marges absorbent la largeur restante.
- Réduction des espacements et de la hauteur de la barre de navigation à la souris. L’agrandissement automatique est réservé aux grands écrans sans pointeur ni survol.
- Compilation client réussie. Alignement contrôlé dans Edge avec des données fictives, notamment à 1 280, 1 440 et 1 920 px.

### 21 décembre 2026 — Retour vers Famille et affichage multi-écrans

- **Navigation** — Coco, Nono et les corvées partagent le même lien de retour vers Famille, accessible au clavier. L’adresse `/taco` reste compatible avec les anciens favoris de Coco.
- **Carnets** — Les résumés, les soins et les documents s’adaptent à la largeur disponible. Sur Nono, les dates et les graduations suivent les points de la courbe. Sur Coco, le sélecteur de fichier est accessible au clavier.
- **Interface** — Alignement des marges de navigation et des cartes, correction des chevauchements dans Courses, Accueil et Tâches. Texte agrandi et contour de sélection renforcé sur grand écran.
- **Contrôle visuel** — Neuf pages parcourues dans Edge avec des données fictives, de 320 à 3 840 pixels de large, en thèmes clair et sombre. Le contrôle sur appareils physiques et à la télécommande reste à faire.
- **Vérifications locales** — Typage et compilations client et serveur réussis. Les 35 tests passent et les trois audits ne signalent aucune vulnérabilité.

### 20 décembre 2026 — Tableau familial, interface et versions

- **Changement de fonctionnement** — [Famille → Enfants](docs/FOYER.md#enfants-et-corvées) regroupe toutes les corvées sur un tableau en lecture seule. La ligne personnelle ressort et chacun peut voir le prochain tour. Suppression de l’onglet principal, des validations et des compteurs.
- **Gestion** — Un seul responsable édite la liste commune et les comptes. Saisie multiligne, poids de 1 à 5 et période commune de 7 jours par défaut. Les lots changent ensemble et chaque personne reçoit tous les lots sur un cycle. Le serveur lit l’ancien format sans écriture avant le premier enregistrement.
- **Interface** — Refonte des cartes Famille, tableau adaptatif, contrastes et police Manrope servie localement. Icône Davin et langue française. Chargement à la demande de l’éditeur et des notifications natives. Suppression des anciens styles de navigation.
- **Versions** — Node 24.24.0, npm 12.2.3, TypeScript 7.1.2, React 19.3.1, Vite 8.4.4, Tailwind 4.3.5, Express 5.3.0 et Capacitor 8.7.1. Les changements majeurs de Capacitor, Helmet et du SDK Anthropic restent séparés de cette mise à jour. La CI réutilise l’installation client pour compiler. Le build autonome conserve son installation propre.
- **Vérifications** — 35 tests locaux (27 serveur, 8 client), typage, compilation, synchronisation Capacitor et trois audits sans alerte. Essais Edge avec données fictives en clair et sombre sur 320, 390, 901 et 1 280 pixels. Les essais ne couvrent ni une base MongoDB réelle ni un appareil natif.

### 20 décembre 2026 — Première version des corvées, remplacée par le tableau familial

**Validation locale** — 33 tests réussis (25 serveur, 8 client) en UTC et à New York. Installation propre, typage, compilation et synchronisation Capacitor réussis. Les trois audits npm indiquent zéro alerte. MongoDB réel et déploiement non testés.

- **Accès** — Nouvelle rubrique [Enfants](server/client/src/pages/Children.tsx), également accessible depuis Famille. Le responsable crée, modifie et supprime des corvées, choisit les comptes et les place dans l’ordre de passage.
- **Rotation** — Durée de 1 à 365 jours, premier tour planifiable, reprise au début de la liste et affichage de la prochaine relève. Le calcul suit le jour du foyer, même après une absence ou un changement d’heure.
- **Droits** — Un seul admin responsable, mémorisé à la première création ou désigné par `CHORES_ADMIN_ID`. Les autres voient uniquement leurs rotations. Seul le responsable ou le participant du tour ayant le droit d’écriture peut cocher ou décocher. Voir les [règles et la configuration](docs/FOYER.md#enfants-et-corvées).
- **Données** — Nouveau planning MongoDB distinct des tâches classiques, avec contrôle de version et synchronisation entre appareils. Aucune migration des tâches existantes.
- **Tests** — [Calcul et droits](server/utils/chores.test.ts), [API avec stockage simulé](server/utils/choreRoutes.test.ts) et essais locaux dans Edge avec comptes fictifs aux largeurs de 320, 390, 901 et 1 440 pixels. Création, ordre, validation, ouverture de l’éditeur et visibilité des commandes vérifiés.

### 20 décembre 2026 — Diagnostic de la CI et préparation de la semaine

#### Incident GitHub Actions

- **Constat distant.** Le [workflow du 13 décembre](https://github.com/Nevyrr/Home-Application/actions/runs/49046764820) a réussi l’installation sur Ubuntu, puis échoué dans `npm run verify`. La stratégie de la matrice a annulé Windows. Les informations disponibles ne permettent pas d’identifier la sous-commande exacte qui a échoué ce jour-là.
- **Reproduction locale.** Sur le code de départ, TypeScript, les 27 tests et la compilation passent. L’audit npm échoue, notamment sur `shell-quote` à la racine. Les audits séparés du serveur et du client remontent aussi des alertes.
- **Correction.** Mise à jour des trois fichiers de verrouillage. Le serveur utilise désormais `tsx watch server.ts` à la place de Nodemon. Le client passe à Capacitor Assets 4 et à la CLI Capacitor 8.7.1, avec une version corrigée de `css-what` imposée pour Assets.
- **Prévention.** Le [workflow Checks](.github/workflows/ci.yml) distingue le typage, les tests, la compilation, la synchronisation mobile et chacun des trois audits. Les deux systèmes terminent indépendamment. Les tests utilisent UTC sur Ubuntu et le fuseau de New York sur Windows.
- **Déploiement.** Le [site Render](https://home-application.onrender.com/) répond. Son interface publique contient le code de personnalisation de l’accueil et du report à demain, déjà présents dans le commit du 13 décembre. La révision exacte en production reste à confirmer. Aucun déploiement n’est défini dans `Checks`. L’ancien dépôt distant Heroku pointe vers une application introuvable avec le compte connecté.

#### Changements visibles

- Sur l’[accueil](server/client/src/pages/Home.tsx), **Aujourd’hui** inclut les retards. **7 prochains jours** couvre demain jusqu’à J+7 inclus. Chaque vue affiche son compteur et permet de déplier la liste au-delà de cinq tâches.
- Les tâches terminées ou sans date valide sont exclues de ces vues. Les échéances sont triées par date, puis par priorité. Le bouton **Demain** reste réservé aux tâches du jour ou en retard.
- Une échéance prévue le 17 septembre apparaissait le 16 à New York dans les notifications. La [gestion des dates](server/client/src/utils/taskAgenda.ts) conserve le jour enregistré pour l’accueil, les routines, le profil et les rappels locaux. L’affichage dans l’onglet Tâches utilise UTC.

#### Résultats locaux

Contrôles effectués sous Windows avec Node 24.21.0 et npm 12.0.2. La vérification complète et les opérations mobiles ont été exécutées dans une copie isolée.

| Contrôle | Résultat au 20 décembre |
| --- | --- |
| Installation propre, typage et compilation | Réussis |
| Tests en UTC, à Budapest et à New York | 20 serveur et 8 client réussis dans chaque fuseau |
| Audits npm de la racine, du serveur et du client | 0 alerte dans chaque dossier |
| Synchronisation Capacitor | Android, iOS et web réussis |
| Génération des ressources | 100 Android, 13 iOS et 7 PWA |

Pour reproduire les contrôles depuis la racine dans une copie propre, exécuter `npm run ci:install`, puis `npm run verify`. Depuis `server/client`, lancer ensuite `npm exec -- cap sync`. Cette dernière commande peut modifier les fichiers des projets mobiles.

Tests de régression à conserver · [Périodes, priorités et changement d’heure](server/client/tests/taskAgenda.test.ts) · [Jour des notifications](server/client/tests/localNotifications.test.ts)

### 13 décembre 2026 — Organisation du foyer

Le commit [`8c1726e`](https://github.com/Nevyrr/Home-Application/commit/8c1726e) ajoute les routines récurrentes et leur historique, les actions rapides, la personnalisation de l’accueil, les espaces Maison et Famille et la synchronisation entre appareils. Les notifications de tâches fonctionnent aussi sans montant. Voir les [règles du foyer et limites de synchronisation](docs/FOYER.md).

### Septembre 2026 — Repères antérieurs

- 21 septembre · [`7ecc3fd`](https://github.com/Nevyrr/Home-Application/commit/7ecc3fd) — révision de la palette et du [système de design](docs/design-system.md).
- 20 septembre · [`b778d15`](https://github.com/Nevyrr/Home-Application/commit/b778d15) — [mise à jour des versions](docs/MISE_A_JOUR_2026-09-20.md).
- 18 et 19 septembre · [Nettoyage et retrait du calendrier](CHECKUP.md), puis [audit technique](docs/AUDIT_TECHNIQUE_2026-09-19.md). Les chiffres d’audit de ces documents correspondent à leurs dates respectives.

## Vérifications restantes

- [ ] Confirmer l’identité du responsable dans Enfants sur l’environnement cible, en particulier si plusieurs administrateurs existent déjà.
- [ ] Avec deux appareils et une base de test, vérifier la persistance du planning et le changement de tour à minuit. Aucun compte réel n’a été modifié.

- [ ] Après publication du correctif, ajouter le lien du nouveau workflow et les résultats Ubuntu et Windows.
- [ ] Vérifier sur Render la branche suivie, le déclencheur du déploiement et le commit effectivement servi. Consigner la date et la révision.
- [ ] Avec deux comptes de test, reporter une tâche à demain. Vérifier qu’elle quitte la vue du jour et apparaît une seule fois dans la semaine sur les deux appareils.
- [ ] Sur téléphone réel, contrôler la date et l’heure du rappel après un report, puis son annulation après validation. Les tests actuels simulent le téléphone.
- [ ] Vérifier l’affichage mobile avec plus de cinq tâches, des titres longs et une semaine vide.

## Idées de fonctionnalités

Ces propositions restent à développer. La priorité reflète l’utilité estimée pour un foyer partagé.

| Priorité | Fonction | Première version utile |
| --- | --- | --- |
| 1 | **Qui s’en occupe ?** | Attribuer une tâche à un membre, filtrer « Pour moi » et indiquer qui l’a terminée. Pour une routine, conserver le responsable au passage suivant. |
| 2 | **Relais familial** | Réunir sur l’accueil le dernier biberon de Nono, le dernier soin de Coco et les prochaines échéances. Afficher l’heure de la dernière mise à jour et ouvrir le bon carnet au toucher. |
| 3 | **Courses hors connexion** | Garder le panier accessible en magasin, marquer les cases en attente de synchronisation et signaler les conflits au retour du réseau. |
| 4 | **Paniers réutilisables** | Enregistrer un panier « Semaine » ou « Bébé » avec les quantités. Avant l’ajout, proposer de fusionner les doublons avec la liste en cours. |
| 5 | **Dépenses à venir** | Additionner les tâches avec montant dues ce mois-ci, séparer les retards et permettre d’ouvrir les échéances qui composent le total. |
| 6 | **Maison connectée** | Après raccordement à Home Assistant, afficher en lecture seule la température, les ouvertures et la fraîcheur des données. Distinguer une valeur inconnue d’un appareil éteint. |

### Suite possible pour les tâches générales

Les rotations sont disponibles localement dans Enfants. La proposition ci-dessous concerne l’extension aux tâches classiques.

**Qui s’en occupe ?** Aujourd’hui, seuls l’auteur et les administrateurs peuvent modifier une tâche. Pour partager les corvées, le responsable désigné pourrait terminer ou reporter sa tâche sans obtenir le droit de la supprimer ni de modifier les autres tâches du foyer.

Scénario de validation proposé : une personne crée « Sortir les poubelles » chaque mardi et l’attribue à une autre. Le responsable voit la tâche dans « Pour moi » et la termine. Les deux téléphones affichent le mardi suivant et l’historique indique un seul passage avec son auteur, même en cas de double appui.

## Mise à jour du journal

Ajouter chaque nouvelle entrée en haut de l’historique. Actualiser le résumé en tête du fichier et cocher les vérifications réalisées. Pour chaque changement, conserver la date, le besoin, le correctif ou la décision, les tests réellement exécutés, les limites et les liens vers le commit, le workflow et le déploiement lorsqu’ils existent. Ne jamais y copier de secrets ni de données familiales réelles.
