// =============================================================================
// taps — Edge Function: admin-crm
// Server-verified Admin CRM API:
// - Verifies caller JWT AND checks public.profiles.is_admin === true (403 otherwise)
// - action = "overview": returns all users with real deal/order counts & totals + audit logs
// - action = "update_subscription": updates user plan & plan_expires_at + records audit log
// =============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return json({ error: 'Authorization required' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { data: me, error: meErr } = await admin.auth.getUser(jwt);
    if (meErr || !me?.user) return json({ error: 'Invalid or expired session' }, 401);

    const { data: adminProfile, error: profErr } = await admin
      .from('profiles')
      .select('id, display_name, telegram_username, is_admin')
      .eq('id', me.user.id)
      .maybeSingle();

    if (profErr || !adminProfile || !adminProfile.is_admin) {
      return json({ error: 'Forbidden: admin role required' }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'overview');

    if (action === 'overview') {
      const [profilesRes, dealsRes, ordersRes, logsRes] = await Promise.all([
        admin.from('profiles').select('id, telegram_id, telegram_username, email, display_name, first_name, last_name, city, spec, role, plan, plan_expires_at, attested, is_admin, lang, created_at, updated_at').order('created_at', { ascending: false }).limit(500),
        admin.from('deals').select('id, user_id, type, status, amount, client, service, deal_date').limit(2000),
        admin.from('orders').select('id, owner_id, section, status, title, budget, created_at').limit(1000),
        admin.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(100)
      ]);

      if (profilesRes.error) throw profilesRes.error;

      const dealsByUser = new Map<string, { total: number; active: number; paid: number; sum: number; items: unknown[] }>();
      for (const d of dealsRes.data || []) {
        const cur = dealsByUser.get(d.user_id) || { total: 0, active: 0, paid: 0, sum: 0, items: [] };
        cur.total += 1;
        if (d.status === 'paid') cur.paid += 1;
        else cur.active += 1;
        cur.sum += Number(d.amount || 0);
        if (cur.items.length < 15) cur.items.push(d);
        dealsByUser.set(d.user_id, cur);
      }

      const ordersByUser = new Map<string, { total: number; open: number; closed: number; items: unknown[] }>();
      for (const o of ordersRes.data || []) {
        const cur = ordersByUser.get(o.owner_id) || { total: 0, open: 0, closed: 0, items: [] };
        cur.total += 1;
        if (o.status === 'open') cur.open += 1;
        else cur.closed += 1;
        if (cur.items.length < 15) cur.items.push(o);
        ordersByUser.set(o.owner_id, cur);
      }

      const users = (profilesRes.data || []).map(u => {
        const ds = dealsByUser.get(u.id) || { total: 0, active: 0, paid: 0, sum: 0, items: [] };
        const os = ordersByUser.get(u.id) || { total: 0, open: 0, closed: 0, items: [] };
        return {
          ...u,
          deals_count: ds.total,
          deals_active: ds.active,
          deals_paid: ds.paid,
          deals_sum: ds.sum,
          deals_preview: ds.items,
          orders_count: os.total,
          orders_open: os.open,
          orders_closed: os.closed,
          orders_preview: os.items
        };
      });

      return json({
        admin: { id: adminProfile.id, name: adminProfile.display_name || adminProfile.telegram_username || 'Admin' },
        users,
        audit_logs: logsRes.data || []
      });
    }

    if (action === 'update_subscription') {
      const targetUserId = String(body.target_user_id || '').trim();
      const newPlan = String(body.plan || '').trim();
      const validPlans = ['free', 'basic', 'pro', 'business'];
      if (!targetUserId || !validPlans.includes(newPlan)) {
        return json({ error: 'Valid target_user_id and plan (free|basic|pro|business) required' }, 400);
      }

      let expiresAt: string | null = null;
      if (newPlan !== 'free' && body.plan_expires_at) {
        const dt = new Date(String(body.plan_expires_at));
        if (isNaN(dt.getTime())) return json({ error: 'Invalid plan_expires_at date' }, 400);
        expiresAt = dt.toISOString();
      }

      const { data: target, error: tErr } = await admin
        .from('profiles')
        .select('id, display_name, telegram_username, plan, plan_expires_at')
        .eq('id', targetUserId)
        .maybeSingle();

      if (tErr || !target) return json({ error: 'Target user not found' }, 404);

      const { error: upErr } = await admin
        .from('profiles')
        .update({ plan: newPlan, plan_expires_at: expiresAt })
        .eq('id', targetUserId);
      if (upErr) throw upErr;

      const auditAction = newPlan === 'free'
        ? 'subscription_disabled'
        : (target.plan === 'free' ? 'subscription_activated' : 'subscription_changed');

      const { error: logErr } = await admin.from('admin_audit_logs').insert({
        admin_id: adminProfile.id,
        admin_name: adminProfile.display_name || adminProfile.telegram_username || 'Admin',
        target_user_id: target.id,
        target_name: target.display_name || target.telegram_username || target.id,
        action: auditAction,
        old_plan: target.plan,
        new_plan: newPlan,
        plan_expires_at: expiresAt,
        note: String(body.note || '').slice(0, 300)
      });
      if (logErr) throw logErr;

      return json({ ok: true, plan: newPlan, plan_expires_at: expiresAt });
    }

    return json({ error: 'Unknown action: ' + action }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
