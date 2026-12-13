# Sécurité du foyer

## Avant de publier

- Sauvegarder la base et vérifier une restauration sur un environnement séparé. Conserver une copie du dernier build compatible.
- Définir `NODE_ENV=production`, `FRONTEND_URL` avec l’origine HTTPS du site sans barre finale et `SECRET` avec une valeur aléatoire privée (32 octets aléatoires encodés en base64, par exemple). Le démarrage de production refuse les valeurs de démonstration et les secrets de moins de 32 caractères. Ne jamais placer ces secrets dans Git ou une variable VITE.
- Laisser `REGISTRATION_CODE` absent entre les invitations. Pour une inscription, choisir un code aléatoire indépendant de SECRET de 16 caractères minimum, puis le retirer. Le serveur désactive les inscriptions si le code est absent ou rejeté. Tous les comptes enregistrés peuvent consulter le foyer, même en lecture seule.
- Vérifier les comptes et les adresses de `DEFAULT_ADMIN_EMAILS` avant activation. Elles sont réservées. Pour le premier administrateur, créer le compte en environnement privé, vérifier son adresse puis seulement ajouter cette adresse à la liste et redémarrer. Les comptes sans droit explicite passent en lecture seule.
- Publier ensemble l’API et le client. Prévoir une reconnexion sur chaque appareil et ouvrir les applications mobiles à jour pour réenregistrer leurs notifications. Les anciens jetons ne sont plus acceptés. En cas de retour à une ancienne version, changer SECRET pour éviter de réactiver les anciens jetons.
- Purger les anciens caches HTTP de documents privés si un proxy ou CDN les a conservés. Désactiver toute mise en cache de /api au niveau du proxy.

## Sessions et confidentialité

Les valeurs par défaut de `ACCESS_TOKEN_TTL` et `REFRESH_TOKEN_TTL` sont 15m et 30d. Vérifier les éventuelles surcharges sur l’hébergeur. La rotation du jeton de renouvellement est à usage unique. Le serveur conserve uniquement une empreinte des nouveaux jetons de renouvellement et garde les dix dernières sessions de chaque compte. La déconnexion ferme la session courante. Un changement de mot de passe ou d’adresse ferme toutes les sessions. Les flux de synchronisation déjà ouverts ne transportent que les noms des modules et se réauthentifient au plus tard après cinq minutes.

Les jetons restent dans le stockage local du client web et de la WebView. Le code JavaScript exécuté sur cette origine y a accès. Limiter les scripts tiers et garder la politique de sécurité du contenu active. Ne pas journaliser Authorization, les corps de requêtes, les URL contenant des jetons ou les données familiales.

## Disponibilité et surveillance

Le serveur limite par IP les requêtes de lecture et les écritures. Il applique des quotas distincts aux connexions, renouvellements, appels IA et envois d’images. Les envois d’images sont limités à 10 Mio et trois transferts simultanés par processus. Le serveur limite les flux temps réel à huit par compte et cent par processus. Ces limites sont locales et repartent à zéro au redémarrage.

Configurer également les protections chez l’hébergeur avant que le trafic arrive à Node. Vérifier le filtrage DDoS, les limites de trafic, les alertes sur les réponses 429 et 5xx, la mémoire et la latence. Conserver le réglage de proxy adapté à Render. Si plusieurs instances sont ajoutées, partager les compteurs et les événements de synchronisation entre instances.

Restreindre le compte MongoDB à la base nécessaire, activer TLS, limiter les origines réseau autorisées et vérifier les sauvegardes. Activer l’authentification multifacteur chez l’hébergeur, sur GitHub et auprès du fournisseur de base de données.

## Vérification

Exécuter `npm run check`, `npm test`, `npm run audit:all` puis les builds web, Android et iOS. Les tests de sessions utilisent une base MongoDB temporaire. Réexaminer les overrides de plist et @grpc/grpc-js lors des mises à jour de Capacitor et Firebase.

Références OWASP sur la [gestion des sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [l’authentification](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) et [l’envoi de fichiers](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
