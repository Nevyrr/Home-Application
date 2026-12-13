# Backend - Home Application

## 📦 Installation

```bash
npm install
```

## ⚙️ Configuration

Créez un fichier `.env` à la racine du dossier `server` avec :

```env
DB_URI=your_mongodb_connection_string
# Générer une valeur aléatoire privée (32 octets encodés en base64).
SECRET=
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=30d
```

## 🚀 Démarrage

```bash
# Mode développement (avec tsx watch)
npm run dev

# Ou depuis la racine du projet
npm run server
```

Le serveur démarre sur le port **4000**.

## Déploiement Render

Configurer `/healthz` comme **Health Check Path**. Le serveur répond 200 si MongoDB est connecté et 503 si la connexion est perdue ou si le serveur est en cours d’arrêt. Sur SIGTERM ou SIGINT, il ferme les flux temps réel et laisse jusqu’à 20 secondes aux requêtes en cours et à la fermeture de MongoDB.

Avec `server` comme répertoire racine, utiliser `npm run build` puis
`npm start`. Le script `prebuild` installe les dépendances verrouillées du
serveur et du client avec les outils TypeScript, même avec `NODE_ENV=production`.

Dans les variables privées du service, définir `DB_URI`, `NODE_ENV=production`,
`FRONTEND_URL` (origine HTTPS du site) et `SECRET`. Le démarrage refuse un
secret de démonstration ou de moins de 32 caractères. Une rotation du secret
impose une reconnexion des appareils. Ne pas copier le fichier local sur Render.
