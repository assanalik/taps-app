/* ==========================================================================
   taps — Public runtime config (safe to commit to GitHub).
   Leave SUPABASE_URL empty to run the site in local demo mode.

   NEVER put here: service_role key, Telegram bot token, Google secrets.
   Those live only in Supabase secrets / Google Apps Script properties.
   ========================================================================== */
window.TAPS_CONFIG = {
  // Supabase → Project Settings → API
  SUPABASE_URL: 'https://xqtcccswcbgfvqvxwydj.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_Z7SsXxDohFs2Vf5D0uOMCg_ZKiA2oXz', // public publishable key (protected by RLS)

  // Telegram bot username without @ (used for Login Widget on the web version)
  TELEGRAM_BOT_USERNAME: 'taps_ads_bot',

  // Current legal documents version recorded on registration consent
  TERMS_VERSION: '2.0'
};
