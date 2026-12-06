import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ENV_PATH = 'src/environments/environment.ts';

const supabaseUrl = (process.env.SUPABASE_URL || process.env.PUBLIC_SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.PUBLIC_SUPABASE_ANON_KEY || '').trim();
const whatsappNumber = (process.env.WHATSAPP_NUMBER || '').trim();

if (!supabaseUrl && !supabaseAnonKey && !whatsappNumber) {
  console.log('[set-env] Sin variables de entorno externas; se mantiene src/environments/environment.ts.');
  process.exit(0);
}

const current = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, 'utf8') : '';
const extract = (key, fallback) => {
  const match = current.match(new RegExp(`${key}:\\s*'([^']*)'`));
  return match?.[1] ?? fallback;
};

const finalUrl = supabaseUrl || extract('supabaseUrl', 'https://TU-PROYECTO-LAGRASSA.supabase.co');
const finalKey = supabaseAnonKey || extract('supabaseAnonKey', 'TU_SUPABASE_PUBLISHABLE_KEY');
const finalWhatsapp = (whatsappNumber || extract('whatsappNumber', '573003637722')).replace(/\D/g, '');

const esc = (v) => v.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

const output = `/**
 * Entorno exclusivo de LA GRA$$A COL (@lagrassacol).
 * Generado en build cuando existen variables de entorno (Vercel / Cloudflare Pages).
 */
export const environment = {
  production: true,
  whatsappNumber: '${esc(finalWhatsapp)}',
  currencyCode: 'COP',
  locale: 'es-CO',
  supabaseUrl: '${esc(finalUrl)}',
  supabaseAnonKey: '${esc(finalKey)}'
};
`;

writeFileSync(ENV_PATH, output, 'utf8');
console.log('[set-env] environment.ts actualizado desde variables de entorno.');
