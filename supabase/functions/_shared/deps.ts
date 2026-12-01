// Dependencias de las Edge Functions (versiones fijadas: mismas en todas las funciones).
export { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.119.0'
export { default as Stripe } from 'npm:stripe@23.1.0'
