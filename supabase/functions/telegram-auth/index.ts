// =============================================================================
// taps — Edge Function: telegram-auth
// Verifies Telegram Mini App initData (or Telegram Login Widget payload) with the
// bot token, creates/finds the Supabase user by Telegram ID and returns a real
// Supabase session. Also supports linking Telegram to an existing (Google) account.
//
// Deploy:  supabase functions deploy telegram-auth --no-verify-jwt
// Secrets: supabase secrets set TELEGRAM_BOT_TOKEN=... [GAS_WEBHOOK_URL=... GAS_SHARED_SECRET=...]
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are injected automatically.
// =============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const GAS_WEBHOOK_URL = Deno.env.get('GAS_WEBHOOK_URL') ?? '';
const GAS_SHARED_SECRET = Deno.env.get('GAS_SHARED_SECRET') ?? '';
const MAX_AUTH_AGE_SEC = 24 * 60 * 60;
const SYNTHETIC_EMAIL_DOMAIN = 'telegram.taps.asia';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const enc = new TextEncoder();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', cryptoKey, enc.encode(data));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

function checkAge(authDate: number) {
  const age = Math.floor(Date.now() / 1000) - authDate;
  if (!authDate || age > MAX_AUTH_AGE_SEC) throw new Error('Telegram auth data expired');
}

/** Telegram Mini App: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
async function verifyWebAppInitData(initData: string): Promise<TgUser> {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash') ?? '';
  params.delete('hash');
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = await hmacSha256(enc.encode('WebAppData'), BOT_TOKEN);
  const calc = toHex(await hmacSha256(secret, dataCheckString));
  if (!hash || !safeEqual(calc, hash)) throw new Error('Invalid Telegram initData signature');
  checkAge(Number(params.get('auth_date')));
  const user = JSON.parse(params.get('user') ?? 'null');
  if (!user?.id) throw new Error('Telegram user missing');
  return user;
}

/** Telegram Login Widget (web, outside Telegram): https://core.telegram.org/widgets/login#checking-authorization */
async function verifyLoginWidget(data: Record<string, unknown>): Promise<TgUser> {
  const { hash, ...rest } = data as Record<string, string>;
  const dataCheckString = Object.keys(rest)
    .filter(k => rest[k] !== undefined && rest[k] !== null)
    .sort()
    .map(k => `${k}=${rest[k]}`)
    .join('\n');
  const secret = await crypto.subtle.digest('SHA-256', enc.encode(BOT_TOKEN));
  const calc = toHex(await hmacSha256(secret, dataCheckString));
  if (!hash || !safeEqual(calc, String(hash))) throw new Error('Invalid Telegram widget signature');
  checkAge(Number(rest.auth_date));
  return {
    id: Number(rest.id),
    first_name: rest.first_name,
    last_name: rest.last_name,
    username: rest.username,
    photo_url: rest.photo_url
  };
}

async function notifyGoogleScript(event: string, payload: Record<string, unknown>) {
  if (!GAS_WEBHOOK_URL) return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    await fetch(GAS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, secret: GAS_SHARED_SECRET, ...payload }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
  } catch (_) {
    // Notifications must never block sign-in.
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!BOT_TOKEN) return json({ error: 'TELEGRAM_BOT_TOKEN secret is not configured' }, 500);

  try {
    const body = await req.json();
    const mode: 'login' | 'link' = body.mode === 'link' ? 'link' : 'login';

    let tgUser: TgUser;
    if (typeof body.initData === 'string' && body.initData) {
      tgUser = await verifyWebAppInitData(body.initData);
    } else if (body.widget && typeof body.widget === 'object') {
      tgUser = await verifyLoginWidget(body.widget);
    } else {
      return json({ error: 'initData or widget payload required' }, 400);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim();

    // ---- MODE: link Telegram to the currently signed-in account (e.g. Google) ----
    if (mode === 'link') {
      const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
      const { data: me, error: meErr } = await admin.auth.getUser(jwt);
      if (meErr || !me?.user) return json({ error: 'Sign in first to link Telegram' }, 401);

      const { data: taken } = await admin.from('profiles').select('id').eq('telegram_id', tgUser.id).maybeSingle();
      if (taken && taken.id !== me.user.id) {
        return json({ error: 'Этот Telegram уже привязан к другому аккаунту taps' }, 409);
      }
      const { error: upErr } = await admin.from('profiles')
        .update({ telegram_id: tgUser.id, telegram_username: tgUser.username ?? null })
        .eq('id', me.user.id);
      if (upErr) throw upErr;
      return json({ linked: true, telegram_id: tgUser.id });
    }

    // ---- MODE: login / register by Telegram ID ----
    let targetEmail = `tg${tgUser.id}@${SYNTHETIC_EMAIL_DOMAIN}`;
    let isNew = false;

    const { data: existing } = await admin.from('profiles').select('id, first_name, last_name, telegram_username, telegram_url').eq('telegram_id', tgUser.id).maybeSingle();
    if (existing) {
      const { data: u } = await admin.auth.admin.getUserById(existing.id);
      if (u?.user?.email) targetEmail = u.user.email;
      // Non-destructive auto-fill: populate empty profile fields only, never overwrite user edits
      const patch: Record<string, unknown> = {};
      if (!existing.first_name && tgUser.first_name) patch.first_name = tgUser.first_name;
      if (!existing.last_name && tgUser.last_name) patch.last_name = tgUser.last_name;
      if (!existing.telegram_username && tgUser.username) patch.telegram_username = tgUser.username;
      if (!existing.telegram_url && tgUser.username) patch.telegram_url = 'https://t.me/' + tgUser.username.replace(/^@/, '');
      if (Object.keys(patch).length > 0) {
        await admin.from('profiles').update(patch).eq('id', existing.id);
      }
    } else {
      const { error: createErr } = await admin.auth.admin.createUser({
        email: targetEmail,
        email_confirm: true,
        user_metadata: {
          provider: 'telegram',
          telegram_id: tgUser.id,
          telegram_username: tgUser.username ?? null,
          first_name: tgUser.first_name ?? '',
          last_name: tgUser.last_name ?? '',
          language_code: tgUser.language_code ?? 'ru',
          full_name: fullName || tgUser.username || `Telegram ${tgUser.id}`,
          avatar_url: tgUser.photo_url ?? null
        }
      });
      if (createErr && !/already/i.test(createErr.message)) throw createErr;
      isNew = !createErr;
    }

    // Mint a real Supabase session without exposing any secret to the browser.
    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: targetEmail
    });
    if (linkErr || !link?.properties?.hashed_token) throw linkErr ?? new Error('Cannot create session link');

    const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });
    let sessData = null;
    let otpErr = null;
    const v1 = await anon.auth.verifyOtp({
      type: 'email',
      token_hash: link.properties.hashed_token
    });
    sessData = v1.data;
    otpErr = v1.error;
    if ((otpErr || !sessData?.session) && link.properties.email_otp) {
      const v2 = await anon.auth.verifyOtp({
        type: 'email',
        email: targetEmail,
        token: link.properties.email_otp
      });
      sessData = v2.data;
      otpErr = v2.error;
    }
    if (otpErr || !sessData?.session) throw otpErr ?? new Error('Cannot create session');
    const sess = sessData;

    if (isNew) {
      await notifyGoogleScript('new_registration', {
        telegram_id: tgUser.id,
        username: tgUser.username ?? '',
        full_name: fullName,
        language: tgUser.language_code ?? '',
        user_id: sess.session.user.id
      });
    }

    return json({
      is_new: isNew,
      session: {
        access_token: sess.session.access_token,
        refresh_token: sess.session.refresh_token
      }
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = /signature|expired/i.test(msg) ? 401 : 500;
    return json({ error: msg }, status);
  }
});
