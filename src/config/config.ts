import { configType } from "../type";

const getRequired = (name: string) => {
  const v = process.env[name];

  if (!v) {
    throw new Error(`Missing env var: ${name}`);
  } 

  return v;
};

const REFRESH_TOKEN_EXPIRES_DAYS = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS ?? 7);
const ADMIN_EMAILS = (process.env.ADMIN_EMAIL ?? '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const CONFIG: configType = {
    JWT_REFRESH_SECRET: getRequired('JWT_REFRESH_SECRET'),
    JWT_SECRET: getRequired('JWT_SECRET'),
    COSMOS_ENDPOINT: getRequired('COSMOS_ENDPOINT'),
    COSMOS_KEY: getRequired('COSMOS_KEY'),
    EMAIL_USER: getRequired('EMAIL_USER'),
    EMAIL_PASSWORD: getRequired('EMAIL_PASSWORD'),
    ADMIN_EMAILS,
    AUTH_SERVICE_URL: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
    PORT: Number(process.env.AUTH_PORT || 3001),
    ACCESS_TOKEN_EXPIRES: process.env.ACCESS_TOKEN_EXPIRES ?? '15m',
    REFRESH_TOKEN_EXPIRES_DAYS,
    REFRESH_TOKEN_TTL_SECONDS: REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60,
    BCRYPT_SALT_ROUNDS: Number(process.env.BCRYPT_SALT_ROUNDS ?? 10),
};
