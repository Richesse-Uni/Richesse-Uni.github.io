// Sur Netlify, la base est fournie par la plateforme, sauf si DATABASE_URL en désigne une autre.
import { getDatabase } from '@netlify/database';
import { definirBassin } from './bd.mjs';
if (!process.env.DATABASE_URL) definirBassin(getDatabase().pool);
