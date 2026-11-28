// FamChat · função "notify": manda aviso no celular dos responsáveis.
// Chamada pelo app depois de um SOS, "Cheguei em casa", foto da agenda ou tarefa feita.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const TEXTS: Record<string, (n: string, extra?: string) => [string, string]> = {
  sos: (n, e) => ["SOS de " + n, e ? e : "Pediu ajuda agora. Abra o FamChat."],
  chegou: (n) => [n + " chegou em casa", "Aviso do FamChat"],
  agenda: (n, e) => [n + " mandou a foto da agenda", e || ""],
  dever: (n) => [n + " terminou o dever", "Veja a foto no FamChat"],
  tarefa: (n, e) => [n + " concluiu uma tarefa", e || ""],
  mensagem: (n, e) => [n, e || "Nova mensagem na família"],
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const admin = createClient(url, service);
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return new Response("sem login", { status: 401, headers: cors });
    const body = await req.json();
    // chaves dos avisos: criadas aqui mesmo na primeira vez e guardadas só no banco
    let { data: sec } = await admin.from("app_secrets").select("name,value").in("name", ["vapid_public", "vapid_private"]);
    if (!sec || sec.length < 2) {
      const g = webpush.generateVAPIDKeys();
      await admin.from("app_secrets").upsert([{ name: "vapid_public", value: g.publicKey }, { name: "vapid_private", value: g.privateKey }]);
      sec = [{ name: "vapid_public", value: g.publicKey }, { name: "vapid_private", value: g.privateKey }];
    }
    const k = Object.fromEntries(sec.map((r) => [r.name, r.value]));
    if (body.action === "key") return new Response(JSON.stringify({ publicKey: k.vapid_public }), { headers: { ...cors, "Content-Type": "application/json" } });
    const { family_id, kind, extra } = body;
    if (!TEXTS[kind]) return new Response("tipo inválido", { status: 400, headers: cors });
    // quem chamou precisa ser da família
    const { data: me } = await admin.from("members").select("id,name").eq("family_id", family_id).eq("user_id", u.user.id).maybeSingle();
    if (!me) return new Response("não é da família", { status: 403, headers: cors });
    webpush.setVapidDetails("mailto:avisos@famchat.app", k.vapid_public, k.vapid_private);
    // SOS vai para todos; o resto, só para os responsáveis
    let q = admin.from("members").select("id").eq("family_id", family_id).neq("id", me.id);
    if (kind !== "sos" && kind !== "mensagem") q = q.eq("role", "resp");
    const { data: targets } = await q;
    const ids = (targets || []).map((t) => t.id);
    if (!ids.length) return new Response(JSON.stringify({ sent: 0 }), { headers: { ...cors, "Content-Type": "application/json" } });
    const { data: subs } = await admin.from("push_subscriptions").select("*").in("member_id", ids);
    const [title, text] = TEXTS[kind](me.name, typeof extra === "string" ? extra.slice(0, 120) : "");
    const payload = JSON.stringify({ title, body: text, tag: kind === "sos" ? "sos" : kind + "-" + me.id, urgent: kind === "sos" });
    let sent = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: kind === "sos" ? 3600 : 43200, urgency: kind === "sos" ? "high" : "normal" }); sent++; }
      catch (e) { if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_subscriptions").delete().eq("id", s.id); }
    }
    return new Response(JSON.stringify({ sent }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500, headers: cors });
  }
});
