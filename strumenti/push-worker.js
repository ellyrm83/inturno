// InTurno: servizio per gli avvisi ad app chiusa (Cloudflare Worker, gratuito).
// Dal servizio passa un avviso breve ("Elisa ha condiviso lo statino · Terminal 1", cifrato: lo legge solo il telefono) o, senza testo, solo "c'è una novità". Mai turni, importi o contenuto degli statini.
// Impostazioni (le inserisci nel pannello Cloudflare, vedi NOTIFICHE.md):
//   SUBS         → archivio KV (le iscrizioni dei telefoni)
//   VAPID_JWK    → chiave privata (segreto)
//   VAPID_PUBLIC → chiave pubblica (la stessa di config.js)
//   PROJECT_ID   → inturno-f5504 (facoltativo, è il valore predefinito)
//   ORIGIN       → https://ellyrm83.github.io (facoltativo, è il valore predefinito)
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const enc = new TextEncoder();
let JWKS = null, JWKS_T = 0;

async function verificaToken(tok, projectId) {
  const [h, p, sg] = String(tok || "").split("."); if (!h || !p || !sg) throw new Error("token");
  const head = JSON.parse(new TextDecoder().decode(unb64u(h))), pay = JSON.parse(new TextDecoder().decode(unb64u(p)));
  if (head.alg !== "RS256") throw new Error("alg");
  if (!JWKS || Date.now() - JWKS_T > 3600e3) { const r = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"); JWKS = (await r.json()).keys; JWKS_T = Date.now(); }
  const jwk = JWKS.find(k => k.kid === head.kid); if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(sg), enc.encode(h + "." + p)))) throw new Error("firma");
  const now = Date.now() / 1000;
  if (pay.aud !== projectId || pay.iss !== "https://securetoken.google.com/" + projectId || pay.exp < now || !pay.sub) throw new Error("claim");
  return pay.sub;
}

async function vapidHeader(endpoint, env) {
  const aud = new URL(endpoint).origin, jwk = JSON.parse(env.VAPID_JWK);
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))), body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: (String(env.ORIGIN || "").split(",")[0].trim() || "https://ellyrm83.github.io") + "/inturno/" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}

// cifratura del messaggio (RFC 8291, aes128gcm): lo legge solo il telefono, nemmeno il servizio di recapito
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
async function cifra(sub, testo) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
  const prk = await hkdf(auth, ecdh, cat(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, prk, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(testo), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub, ct);
}
async function invia(sub, env, msg) {
  const h = { Authorization: await vapidHeader(sub.endpoint, env), TTL: "86400", Urgency: "normal" };
  let body = null;
  if (msg && sub.keys && sub.keys.p256dh && sub.keys.auth) { try { body = await cifra(sub, JSON.stringify(msg)); h["Content-Encoding"] = "aes128gcm"; h["Content-Type"] = "application/octet-stream"; } catch (e) { body = null; } }
  if (!body) h["Content-Length"] = "0";
  const r = await fetch(sub.endpoint, { method: "POST", headers: h, body });
  return r.status;
}

// ---- lucchetto Cloudflare Access: aggiunge email alla lista «Persone autorizzate» ----
async function lucchetto(env, emails, ammessi) {
  if (!env.CF_TOKEN) throw new Error("manca il segreto CF_TOKEN nel servizio avvisi");
  const cf = async (u, o = {}) => { const r = await fetch("https://api.cloudflare.com/client/v4" + u, { ...o, headers: { Authorization: "Bearer " + env.CF_TOKEN, "Content-Type": "application/json" } }); const j = await r.json().catch(() => ({})); if (!j.success) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || "Cloudflare " + r.status); return j.result; };
  const acc = env.CF_ACCOUNT || ((await cf("/accounts"))[0] || {}).id; if (!acc) throw new Error("account Cloudflare non trovato");
  const host = (env.CF_DOMAIN || ammessi.find(o => /pages\.dev$/.test(o)) || "").replace(/^https?:\/\//, "");
  const app = (await cf(`/accounts/${acc}/access/apps`)).find(a => String(a.domain || "").replace(/\/.*$/, "") === host || (a.self_hosted_domains || []).includes(host));
  if (!app) throw new Error("applicazione del lucchetto non trovata per " + host);
  const pl = (app.policies || []).find(x => x.decision === "allow") || (app.policies || [])[0]; if (!pl) throw new Error("criterio non trovato");
  let base = `/accounts/${acc}/access/policies/${pl.id}`, pol; try { pol = await cf(base); } catch (e) { base = `/accounts/${acc}/access/apps/${app.id}/policies/${pl.id}`; pol = await cf(base); }
  const gia = new Set((pol.include || []).filter(r => r.email).map(r => String(r.email.email).toLowerCase())), nuove = emails.filter(e => !gia.has(e));
  if (nuove.length) {
    const corpo = { name: pol.name, decision: pol.decision, include: (pol.include || []).concat(nuove.map(e => ({ email: { email: e } }))), exclude: pol.exclude || [], require: pol.require || [] };
    ["session_duration", "approval_required", "isolation_required", "purpose_justification_required", "precedence"].forEach(k => { if (pol[k] != null) corpo[k] = pol[k]; });
    await cf(base, { method: "PUT", body: JSON.stringify(corpo) });
  }
  return { aggiunte: nuove.length, gia: emails.length - nuove.length, totale: gia.size + nuove.length };
}
const EMAIL_OK = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const normC = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
// pagina pubblica dell'invito: fuori dal lucchetto, la persona scrive solo la sua email
const PAGINA = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Invito a InTurno</title>
<style>body{margin:0;font-family:-apple-system,system-ui,sans-serif;background:#f6f1ea;color:#2b2420;display:flex;min-height:100vh;align-items:center;justify-content:center}
.c{background:#fff;border-radius:18px;padding:26px 22px;max-width:380px;width:88%;box-shadow:0 6px 24px #0001}h1{font-size:22px;margin:0 0 6px}p{line-height:1.45;color:#5a504a}
label{display:block;font-weight:600;margin:14px 0 6px}input{width:100%;box-sizing:border-box;font-size:17px;padding:12px;border:1px solid #d8cfc6;border-radius:12px}
#c{font-family:ui-monospace,monospace;letter-spacing:2px;text-transform:uppercase}button{width:100%;margin-top:16px;font-size:17px;padding:13px;border:0;border-radius:12px;background:#b3261e;color:#fff;font-weight:600}
.err{color:#b3261e;min-height:1.2em}.ok{background:#eaf5ec;border-radius:12px;padding:12px;color:#22543d}</style></head><body><div class="c">
<h1>🎟️ Benvenuto in InTurno</h1><p>Hai ricevuto un invito. Scrivi la tua email: ti servirà subito dopo per ricevere il codice di accesso.</p>
<form id="f"><label for="e">La tua email</label><input id="e" type="email" autocomplete="email" autocapitalize="none" required placeholder="nome@esempio.it">
<label for="c">Codice invito</label><input id="c" maxlength="7" autocomplete="off" required><button id="b">Continua</button><p class="err" id="m"></p></form></div>
<script>const q=new URLSearchParams(location.search),c=document.getElementById("c"),e=document.getElementById("e"),m=document.getElementById("m"),b=document.getElementById("b");c.value=(q.get("c")||"").toUpperCase();
document.getElementById("f").onsubmit=async ev=>{ev.preventDefault();m.textContent="";b.disabled=true;b.textContent="Un momento…";
try{const r=await fetch(location.pathname,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({c:c.value,email:e.value})});const j=await r.json();if(!r.ok||!j.ok)throw new Error(j.errore||"Non riuscito");
document.querySelector(".c").innerHTML='<h1>✅ Fatto!</h1><div class="ok">Adesso si apre InTurno.<br><br>1. Scrivi di nuovo <b>'+e.value.replace(/[<>&]/g,"")+'</b><br>2. Ti arriva per email un <b>codice di 6 cifre</b>: inseriscilo<br>3. Crea il tuo account e tocca <b>«Entra con il codice»</b></div><p><a href="'+j.vai+'">Se non si apre da sola, tocca qui</a></p>';
setTimeout(()=>location.href=j.vai,6000);}catch(x){m.textContent=x.message;b.disabled=false;b.textContent="Continua";}};</script></body></html>`;

export default {
  async fetch(req, env) {
    // ORIGIN può contenere più indirizzi separati da virgola (vecchio e nuovo durante il trasloco): risponde solo a quelli
    const ammessi = String(env.ORIGIN || "https://ellyrm83.github.io").split(",").map(x => x.trim().replace(/\/+$/, "")).filter(Boolean), richiesta = req.headers.get("Origin") || "";
    const origin = ammessi.includes(richiesta) ? richiesta : ammessi[0], projectId = env.PROJECT_ID || "inturno-f5504";
    const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" };
    const out = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...cors, "Content-Type": "application/json" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const via = new URL(req.url).pathname.replace(/\/$/, "");
    // calendario in abbonamento: Google / iPhone lo rileggono da soli, gli eventi cambiati si aggiornano senza doppioni
    const mc = /^\/cal\/([a-f0-9]{40})\.ics$/.exec(via);
    if (mc && req.method === "GET") { const ics = await env.SUBS.get("cal:" + mc[1]); if (!ics) return new Response("non trovato", { status: 404 });
      return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "max-age=900", "X-Robots-Tag": "noindex" } }); }
    if (via === "/benvenuto" && req.method === "GET") return new Response(PAGINA, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
    if (via === "/benvenuto" && req.method === "POST") {
      const ip = req.headers.get("CF-Connecting-IP") || "?", kip = "ip:" + ip + ":" + Math.floor(Date.now() / 3600e3), n = parseInt((await env.SUBS.get(kip)) || "0", 10);
      if (n >= 15) return out({ errore: "Troppi tentativi: riprova tra un'ora." }, 429); await env.SUBS.put(kip, String(n + 1), { expirationTtl: 7200 });
      let b = {}; try { b = await req.json(); } catch (e) {}
      const c = normC(b.c), email = String(b.email || "").trim().toLowerCase();
      if (!EMAIL_OK(email)) return out({ errore: "Controlla l'email: sembra scritta male." }, 400);
      const rec = c.length === 6 ? JSON.parse((await env.SUBS.get("inv:" + c)) || "null") : null;
      if (!rec || rec.scade <= Date.now()) return out({ errore: "Codice non valido o scaduto. Chiedine uno nuovo a chi ti ha invitato." }, 400);
      if (rec.email && rec.email !== email) return out({ errore: "Questo codice è già stato usato con un'altra email." }, 400);
      if (!rec.email) {
        try { await lucchetto(env, [email], ammessi); } catch (e) { return out({ errore: "Non riesco a sbloccare l'accesso adesso: riprova tra poco." }, 502); }
        rec.email = email; rec.quando = Date.now(); await env.SUBS.put("inv:" + c, JSON.stringify(rec), { expiration: Math.max(Math.floor(rec.scade / 1000), Math.floor(Date.now() / 1000) + 120) });
        const own = await env.SUBS.get("owner");
        if (own) { const msg = { t: "🎟️ " + (rec.nome || "Una persona") + " ha aperto l'invito", b: email + " è sbloccata nel lucchetto. Ora crea l'account.", apri: "inv" };
          const l = JSON.parse((await env.SUBS.get("s:" + own)) || "[]"); for (const s of l) { try { await invia(s, env, msg); } catch (e) {} } }
      }
      const app = (await env.SUBS.get("app")) || ammessi.find(o => /pages\.dev$/.test(o)) || ammessi[0];
      return out({ ok: true, vai: app.replace(/\/$/, "") + "/?invito=" + c });
    }
    if (req.method !== "POST") return out({ ok: true, servizio: "InTurno avvisi" });
    const path = new URL(req.url).pathname.replace(/\/$/, "");
    let uid; try { uid = await verificaToken((req.headers.get("Authorization") || "").replace(/^Bearer /, ""), projectId); } catch (e) { return out({ errore: "non autorizzato" }, 401); }
    let body = {}; try { body = await req.json(); } catch (e) {}
    const chiave = u => "s:" + u;
    const leggi = async u => { try { return JSON.parse((await env.SUBS.get(chiave(u))) || "[]"); } catch (e) { return []; } };
    if (path === "/sub") {
      const s = body.sub; if (!s || !/^https:\/\//.test(s.endpoint || "") || !s.keys) return out({ errore: "iscrizione non valida" }, 400);
      const l = (await leggi(uid)).filter(x => x.endpoint !== s.endpoint); l.unshift({ endpoint: s.endpoint, keys: { p256dh: String(s.keys.p256dh || ""), auth: String(s.keys.auth || "") } });
      await env.SUBS.put(chiave(uid), JSON.stringify(l.slice(0, 5))); return out({ ok: true });
    }
    if (path === "/unsub") { const l = (await leggi(uid)).filter(x => x.endpoint !== body.endpoint); await env.SUBS.put(chiave(uid), JSON.stringify(l)); return out({ ok: true }); }
    if (path === "/send") {
      const to = body.prova === true ? [uid] : [...new Set(Array.isArray(body.to) ? body.to : [])].filter(u => typeof u === "string" && u && u !== uid).slice(0, 50); if (!to.length) return out({ ok: true, inviati: 0 });
      if (!env.VAPID_JWK) return out({ errore: "manca VAPID_JWK" }, 500);
      if (body.prova === true) { try { const j = JSON.parse(env.VAPID_JWK), raw = new Uint8Array([4, ...unb64u(j.x), ...unb64u(j.y)]); if (b64u(raw) !== String(env.VAPID_PUBLIC || "").replace(/=+$/, "")) return out({ errore: "chiavi diverse" }, 500); } catch (e) { return out({ errore: "VAPID_JWK non valida" }, 500); } }
      const ora = "r:" + uid + ":" + Math.floor(Date.now() / 3600e3), n = parseInt((await env.SUBS.get(ora)) || "0", 10);
      if (n >= 60) return out({ errore: "troppi avvisi, riprova più tardi" }, 429);
      await env.SUBS.put(ora, String(n + 1), { expirationTtl: 7200 });
      const m0 = body.msg, msg = m0 && typeof m0.t === "string" ? { t: m0.t.slice(0, 60), b: String(m0.b || "").slice(0, 120), apri: /^[a-z]{1,12}$/.test(m0.apri || "") ? m0.apri : undefined } : null; let inviati = 0, iscritti = 0, ultimo = "";
      for (const u of to) { const l = await leggi(u), vivi = []; iscritti += l.length;
        for (const s of l) { let st = 0; try { st = await invia(s, env, msg); } catch (e) { st = 0; ultimo = String(e && e.message || e).slice(0, 80); } if (st && (st < 200 || st >= 300)) ultimo = "stato " + st; if (st === 404 || st === 410) continue; vivi.push(s); if (st >= 200 && st < 300) inviati++; }
        if (vivi.length !== l.length) await env.SUBS.put(chiave(u), JSON.stringify(vivi)); }
      return out(body.prova === true ? { ok: true, inviati, iscritti, ultimo } : { ok: true, inviati });
    }
    // lucchetto Cloudflare: la proprietaria aggiunge le email delle persone autorizzate (serve il segreto CF_TOKEN)
    // trasloco: ogni app dice da quale indirizzo è aperta; la proprietaria vede chi è già passato al nuovo
    if (path === "/dove") { const nuovo = /\.pages\.dev$/.test(String(body.host || "")), k = "dove:" + uid, prima = JSON.parse((await env.SUBS.get(k)) || "{}");
      const rec = { ultimo: Date.now(), nuovo: nuovo ? (prima.nuovo || Date.now()) : (prima.nuovo || 0), vecchio: nuovo ? (prima.vecchio || 0) : Date.now(), nome: String(body.nome || prima.nome || "").slice(0, 60) }; await env.SUBS.put(k, JSON.stringify(rec));
      // prima volta dal nuovo indirizzo: avviso alla proprietaria
      if (nuovo && !prima.nuovo) { const own = await env.SUBS.get("owner"); if (own && own !== uid) { const msg = { t: "✅ Trasloco fatto", b: (rec.nome || "Una persona") + " è passata alla nuova InTurno", apri: "inv" };
        const l = JSON.parse((await env.SUBS.get("s:" + own)) || "[]"); for (const sub of l) { try { await invia(sub, env, msg); } catch (e) {} } } }
      return out({ ok: true }); }
    // messaggio della proprietaria a tutti: resta qui finché non ne manda un altro, ogni app lo mostra una volta
    if (path === "/annuncio") return out({ ok: true, a: JSON.parse((await env.SUBS.get("annuncio")) || "null") });
    if (path === "/annuncio-set") {
      const own = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/config/owner`, { headers: { Authorization: req.headers.get("Authorization") || "" } }).then(r => r.json()).catch(() => ({}));
      if (!own.fields || !own.fields.uid || own.fields.uid.stringValue !== uid) return out({ errore: "solo la proprietaria" }, 403);
      const a = { id: Date.now(), t: String(body.t || "🆕 Novità InTurno").slice(0, 80), b: String(body.b || "").slice(0, 2000) }; if (!a.b.trim()) return out({ errore: "messaggio vuoto" }, 400);
      await env.SUBS.put("annuncio", JSON.stringify(a)); return out({ ok: true, a }); }
    if (path === "/migrati") {
      const own = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/config/owner`, { headers: { Authorization: req.headers.get("Authorization") || "" } }).then(r => r.json()).catch(() => ({}));
      if (!own.fields || !own.fields.uid || own.fields.uid.stringValue !== uid) return out({ errore: "solo la proprietaria" }, 403);
      const res = {}; let cur; do { const l = await env.SUBS.list({ prefix: "dove:", cursor: cur }); for (const k of l.keys) { try { res[k.name.slice(5)] = JSON.parse(await env.SUBS.get(k.name)); } catch (e) {} } cur = l.list_complete ? null : l.cursor; } while (cur);
      return out({ ok: true, dove: res }); }
    if (path === "/cal" || path === "/cal-off") {
      let tok = await env.SUBS.get("caltok:" + uid);
      if (path === "/cal-off") { if (tok) { await env.SUBS.delete("cal:" + tok); await env.SUBS.delete("caltok:" + uid); } return out({ ok: true }); }
      const ics = String(body.ics || ""); if (!/^BEGIN:VCALENDAR/.test(ics) || ics.length > 900000) return out({ errore: "calendario non valido" }, 400);
      if (!tok) { const b = new Uint8Array(20); crypto.getRandomValues(b); tok = [...b].map(x => x.toString(16).padStart(2, "0")).join(""); await env.SUBS.put("caltok:" + uid, tok); }
      await env.SUBS.put("cal:" + tok, ics); return out({ ok: true, url: new URL(req.url).origin + "/cal/" + tok + ".ics" });
    }
    // solo la proprietaria: sblocco manuale e sincronizzazione dei codici invito attivi
    if (path === "/accesso" || path === "/inviti-sync") {
      const own = await fetch(`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/config/owner`, { headers: { Authorization: req.headers.get("Authorization") || "" } }).then(r => r.json()).catch(() => ({}));
      if (!own.fields || !own.fields.uid || own.fields.uid.stringValue !== uid) return out({ errore: "solo la proprietaria" }, 403);
      await env.SUBS.put("owner", uid);
      if (path === "/inviti-sync") {
        if (typeof body.app === "string" && ammessi.includes(body.app.replace(/\/$/, ""))) await env.SUBS.put("app", body.app.replace(/\/$/, ""));
        const vivi = new Map((Array.isArray(body.inviti) ? body.inviti : []).map(x => [normC(x.c), x]).filter(([c, x]) => c.length === 6 && +x.scade > Date.now()));
        const lista = await env.SUBS.list({ prefix: "inv:" }), aperti = {};
        for (const k of lista.keys) { const c = k.name.slice(4); if (!vivi.has(c)) await env.SUBS.delete(k.name); }
        for (const [c, x] of vivi) { const prima = JSON.parse((await env.SUBS.get("inv:" + c)) || "null") || {}; const rec = { nome: String(x.nome || "").slice(0, 50), scade: +x.scade, email: prima.email || "", quando: prima.quando || 0 };
          if (rec.email) aperti[c] = rec.email; await env.SUBS.put("inv:" + c, JSON.stringify(rec), { expiration: Math.max(Math.floor(rec.scade / 1000), Math.floor(Date.now() / 1000) + 120) }); }
        return out({ ok: true, codici: vivi.size, aperti });
      }
      const emails = [...new Set((Array.isArray(body.emails) ? body.emails : []).map(e => String(e).trim().toLowerCase()).filter(EMAIL_OK))].slice(0, 100);
      if (!emails.length) return out({ errore: "nessuna email valida" }, 400);
      try { return out({ ok: true, ...(await lucchetto(env, emails, ammessi)) }); } catch (e) { return out({ errore: String(e.message || e).slice(0, 160) }, 502); }
    }
    return out({ errore: "percorso sconosciuto" }, 404);
  },
};
