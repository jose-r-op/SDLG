/**
 * Entorno exclusivo de LA GRA$$A COL (@lagrassacol).
 * Reemplaza whatsappNumber, supabaseUrl y supabaseAnonKey con las credenciales
 * del proyecto Supabase propio del cliente antes de desplegar a producción.
 */
export const environment = {
  production: true,
  whatsappNumber: '573003637722',
  currencyCode: 'COP',
  locale: 'es-CO',
  supabaseUrl: 'https://TU-PROYECTO-LAGRASSA.supabase.co',
  supabaseAnonKey: 'TU_SUPABASE_PUBLISHABLE_KEY'
};
