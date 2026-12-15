// Supabase Edge Function: Admin creates Teacher accounts, Teachers (and Admin) create Student accounts.
// It creates the login, sets the role/course, and emails "your account has been created".
// Secrets (same ones as notify-password-accepted): BREVO_API_KEY, BREVO_SENDER.
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const PROGRAMS = ["BSIT", "BSENT", "BSIE", "BSBA", "DIT"];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ .,'-]{1,30}$/;
const EMAIL_RE = /^[a-z0-9._+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: auth } } });
    const { data: u } = await caller.auth.getUser();
    if (!u?.user) return json({ error: "Please log in again." }, 401);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: me } = await admin.from("profiles").select("id,name,role,status,program").eq("id", u.user.id).single();
    if (!me || me.status !== "active" || !["admin", "superadmin"].includes(me.role)) return json({ error: "You are not allowed to do this." }, 403);

    const b = await req.json();
    const kind = b.kind === "teacher" ? "teacher" : "student";
    if (kind === "teacher" && me.role !== "superadmin") return json({ error: "Only the Admin can create Teacher accounts." }, 403);
    const first = String(b.first ?? "").trim().replace(/\s+/g, " ");
    const last = String(b.last ?? "").trim().replace(/\s+/g, " ");
    const email = String(b.email ?? "").trim().toLowerCase();
    const password = String(b.password ?? "");
    const program = String(b.program ?? "");
    if (!NAME_RE.test(first) || !NAME_RE.test(last)) return json({ error: "Enter a first and last name (letters only)." }, 400);
    const name = `${first} ${last}`.slice(0, 60);
    if (!EMAIL_RE.test(email) || email.length > 80) return json({ error: "Enter a valid email address, for example name@gmail.com." }, 400);
    if (password.length < 8 || password.length > 72) return json({ error: "The password must be 8 to 72 characters." }, 400);
    if (!PROGRAMS.includes(program)) return json({ error: "Choose a course." }, 400);
    if (kind === "student" && me.role === "admin" && me.program && me.program !== program) {
      return json({ error: `You can only create ${me.program} students.` }, 403);
    }
    for (const t of [first, last, email.split("@")[0]]) {
      const { data: bad } = await admin.rpc("text_problem", { p: t });
      if (bad) return json({ error: "That wording or email isn't allowed. Please change it." }, 400);
    }
    const { data: taken } = await admin.rpc("username_taken", { p_email: email });
    if (taken) return json({ error: "That email already has an account." }, 409);
    if (kind === "student") {
      const { data: dup } = await admin.rpc("name_registered", { p_name: name });
      if (dup) return json({ error: `A student named ${name} already exists.` }, 409);
    }

    const { data: made, error: mkErr } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { name },
    });
    if (mkErr || !made?.user) return json({ error: "Couldn't create that account. The name or email may already be used." }, 400);
    const patch = kind === "teacher"
      ? { role: "admin", status: "active", name, first_name: first, last_name: last, program }
      : { role: "user", status: "approved", name, first_name: first, last_name: last, program, created_by: me.id, created_by_name: me.name };
    const { error: upErr } = await admin.from("profiles").update(patch).eq("id", made.user.id);
    if (upErr) {
    console.error("Profile update failed", upErr.message);
      await admin.auth.admin.deleteUser(made.user.id);
      return json({ error: "Couldn't finish creating that account. Please try again." }, 400);
    }

    // Email (best effort): the account is created even if the email can't be sent.
    let emailSent = false;
    try {
      const key = Deno.env.get("BREVO_API_KEY"), sender = Deno.env.get("BREVO_SENDER");
      if (key && sender) {
        const line = kind === "teacher"
          ? "Your Teacher account has been created. Please proceed to open your account."
          : "Your account has been created. Please proceed to open your account.";
        const html = `<p>Hi, <b>${esc(first)}</b></p><p>${line}</p><p>Log in with this email address (<b>${esc(email)}</b>) and the password given to you by your ${kind === "teacher" ? "Admin" : "Teacher"}. You can change it any time with <i>Forgot password</i>.</p><p style="color:#666">WB-T&amp;C Progress Monitoring System</p><hr style="border:none;border-top:1px solid #ddd"><p style="color:#888;font-size:12px">Data Privacy Notice: Your personal information is collected and handled in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173). It is used only for your WB-T&amp;C account. If you did not expect this email, you can ignore it.</p>`;
        const r = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": key, "content-type": "application/json" },
          body: JSON.stringify({ sender: { name: "WB-T&C", email: sender }, to: [{ email }], subject: "Your account has been created", htmlContent: html }),
        });
        emailSent = r.ok;
        if (!r.ok) console.error("Brevo error", r.status, await r.text());
      } else {
        console.error("Missing BREVO_API_KEY or BREVO_SENDER secret");
      }
    } catch (e) { console.error("Email failed", String(e)); }
    return json({ ok: true, emailSent });
  } catch (e) {
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
