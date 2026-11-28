// =================================================================
// SUPABASE CONFIG — paste your Project URL and publishable (anon) key here.
// Supabase Dashboard → Project Settings → API.
// NEVER put the secret / service_role key in this file.
// =================================================================
const SUPABASE_URL = 'https://xiencoqiomwbcfqhnlfy.supabase.co';
const SUPABASE_KEY = 'sb_publishable_FDGLiBknc6Xd3sKNpUVYSQ_gOpjFWa8';


const configured = !SUPABASE_URL.includes('YOUR-PROJECT-ID') && !SUPABASE_KEY.startsWith('YOUR-');
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;
