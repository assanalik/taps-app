/* ==========================================================================
   taps — Public runtime config (safe to commit to GitHub).
   Leave SUPABASE_URL empty to run the site in local demo mode.

   NEVER put here: service_role key, Telegram bot token, Google secrets.
   Those live only in Supabase secrets / Google Apps Script properties.
   ========================================================================== */
window.TAPS_CONFIG = {
  // Supabase → Project Settings → API
  SUPABASE_URL: 'https://ymssaxzkbznbquepwzmc.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_nU2Y8yE3NEnjkzmdIkXvMQ_k-Ue_6ia', // public publishable key (protected by RLS)

  // Telegram bot username without @ (used for Login Widget on the web version)
  TELEGRAM_BOT_USERNAME: 'taps_kz_bot',

  // Current legal documents version recorded on registration consent
  TERMS_VERSION: '2.0'
};
