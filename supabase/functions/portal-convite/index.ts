// Convites da equipe: o administrador cria um link de uso único; a pessoa define a própria senha.
// A autorização é feita aqui (verify_jwt desligado): "criar" exige sessão de administrador; "aceitar" exige o código do convite.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const db = createClient(Deno.env.get("SUPABASE_URL")!, keys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (t: string) => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))));

async function criar(req: Request, b: Record<string, unknown>) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data: s } = await db.auth.getUser(jwt);
  if (!s?.user) return reply({ erro: "Entre novamente." }, 401);
  const { data: eu } = await db.from("portal_admins").select("papel").eq("user_id", s.user.id).maybeSingle();
  if (eu?.papel !== "owner") return reply({ erro: "Só o administrador cria convites." }, 403);
  const email = String(b.email ?? "").trim().toLowerCase();
  const { data: alvo } = await db.from("portal_admins").select("email").eq("email", email).maybeSingle();
  if (!alvo) return reply({ erro: "Adicione a pessoa à equipe primeiro." }, 404);
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.from("portal_convites").delete().eq("email", email);
  const { error } = await db.from("portal_convites").insert({ token_hash: await sha256(token), email });
  return error ? reply({ erro: "Não foi possível criar o convite." }, 500) : reply({ token });
}

async function aceitar(b: Record<string, unknown>) {
  const token = String(b.token ?? ""), senha = String(b.senha ?? "");
  if (senha.length < 12 || new TextEncoder().encode(senha).length > 72) return reply({ erro: "A senha precisa ter de 12 a 72 caracteres." }, 400);
  const h = /^[0-9a-f]{64}$/.test(token) ? await sha256(token) : "";
  const agora = new Date().toISOString();
  const { data: c } = await db.from("portal_convites").update({ usado_em: agora }).eq("token_hash", h).is("usado_em", null).gt("expira_em", agora).select("email").maybeSingle();
  if (!c) return reply({ erro: "Convite inválido, vencido ou já usado. Peça um novo ao administrador." }, 400);
  const desfazer = async (erro: string) => {
    await db.from("portal_convites").update({ usado_em: null }).eq("token_hash", h);
    return reply({ erro }, 400);
  };
  // Recriar o login encerra qualquer sessão antiga e descarta contas criadas por terceiros com o mesmo e-mail.
  const { data: uid, error: e1 } = await db.rpc("portal_uid", { p_email: c.email });
  if (e1) return desfazer("Não foi possível concluir. Tente de novo.");
  if (uid) {
    const { error } = await db.auth.admin.deleteUser(uid);
    if (error) return desfazer("Não foi possível concluir. Tente de novo.");
  }
  const { data: novo, error: e2 } = await db.auth.admin.createUser({ email: c.email, password: senha, email_confirm: true });
  if (e2) return desfazer("Não foi possível usar essa senha. Escolha outra.");
  const { error: e3 } = await db.from("portal_admins").update({ user_id: novo.user.id }).eq("email", c.email);
  return e3 ? desfazer("Não foi possível concluir. Tente de novo.") : reply({ email: c.email });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({ erro: "Método inválido." }, 405);
  const b = await req.json().catch(() => null);
  if (b?.acao === "criar") return criar(req, b);
  if (b?.acao === "aceitar") return aceitar(b);
  return reply({ erro: "Pedido inválido." }, 400);
});
