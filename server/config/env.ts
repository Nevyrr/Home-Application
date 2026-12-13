/**
 * Validation et chargement des variables d'environnement
 */

interface EnvConfig {
  DB_URI: string;
  SECRET: string;
  PORT: string;
  NODE_ENV: string;
  FRONTEND_URL: string;
  ACCESS_TOKEN_TTL: string;
  REFRESH_TOKEN_TTL: string;
  REMINDER_TIME_ZONE: string;
  GOOGLE_CLIENT_ID?: string;
  EMAIL_USER?: string;
  EMAIL_PASS?: string;
  DEFAULT_ADMIN_EMAILS?: string;
  CHORES_ADMIN_ID?: string;
  ANTHROPIC_API_KEY?: string;
  REGISTRATION_CODE?: string;
}

const requiredEnvVars = ['DB_URI', 'SECRET'] as const;

/**
 * Valide que toutes les variables d'environnement requises sont présentes
 */
export const validateEnv = (): EnvConfig => {
  const missing: string[] = [];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Variables d'environnement manquantes: ${missing.join(', ')}\n` +
      'Veuillez créer un fichier .env dans le dossier server avec ces variables.'
    );
  }

  const secret = process.env.SECRET!;
  if (process.env.NODE_ENV === "production" && (secret.trim().length < 32 ||
      secret.startsWith("votre_cle_secrete") || secret.startsWith("ma_super_cle_secrete"))) {
    throw new Error("Configurer SECRET avec une clé aléatoire privée de 32 caractères minimum.");
  }

  let code = process.env.REGISTRATION_CODE;
  if (process.env.NODE_ENV === "production" && code &&
      (code.trim().length < 16 || code === "un_code_secret_a_partager_avec_ta_famille" || code === secret)) {
    console.warn("Inscriptions désactivées. Configurer un code privé et distinct de 16 caractères minimum.");
    code = undefined;
  }

  return {
    DB_URI: process.env.DB_URI!,
    SECRET: process.env.SECRET!,
    PORT: process.env.PORT || '4000',
    NODE_ENV: process.env.NODE_ENV || 'development',
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
    ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL || '15m',
    REFRESH_TOKEN_TTL: process.env.REFRESH_TOKEN_TTL || '30d',
    REMINDER_TIME_ZONE: process.env.REMINDER_TIME_ZONE || 'Europe/Paris',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASS: process.env.EMAIL_PASS,
    DEFAULT_ADMIN_EMAILS: process.env.DEFAULT_ADMIN_EMAILS,
    CHORES_ADMIN_ID: process.env.CHORES_ADMIN_ID?.trim(),
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    REGISTRATION_CODE: code,
  };
};

export const env = validateEnv();

