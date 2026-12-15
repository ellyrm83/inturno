// Service worker: l'app si apre anche senza rete (i dati si sincronizzano appena torna la connessione)
const CACHE = "inturno-v257";
// librerie pesanti con la versione nel nome (pdf.js): si scaricano una volta e restano, anche dopo gli aggiornamenti dell'app
const LIB = "inturno-lib-1";
const FILES = ["./", "index.html", "config.js", "adapter.js", "migra.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-180.png", "privacy.html", "icon-180-natale.png", "icon-192-natale.png", "icon-512-natale.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== LIB).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// file calendario (.ics) preparati dall'app: su iPhone si aprono con «Aggiungi al calendario»
const ICS = new Map();
self.addEventListener("message", e => { const d = e.data || {}; if (d.type === "ics" && d.id) { ICS.set(d.id, d.data); setTimeout(() => ICS.delete(d.id), 10 * 60 * 1000); if (e.ports && e.ports[0]) e.ports[0].postMessage("ok"); } });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin === location.origin && u.pathname.endsWith("/cal.ics")) { const body = ICS.get(u.searchParams.get("id")); if (body) { e.respondWith(new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": "inline; filename=InTurno.ics" } })); return; } }
  if (u.origin === location.origin && /\/pdf\.js$/.test(u.pathname)) {
    e.respondWith(caches.open(LIB).then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; })))); return; }
  if (u.origin === location.origin) {
    // rete prima (per avere sempre l'ultima versione), cache se offline
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
  } else if (u.host === "www.gstatic.com") {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })));
  }
});

// tocco sulla notifica: apre l'app direttamente sul contenuto (casella notifiche, o inviti per la proprietaria)
self.addEventListener("notificationclick", e => { e.notification.close(); const apri = (e.notification.data && e.notification.data.apri) || "inbox";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => { for (const w of ws) { if ("focus" in w) { try { w.postMessage({ apri }); } catch (x) {} return w.focus(); } } return clients.openWindow("./?apri=" + apri); })); });
// avvisi ad app chiusa: arriva solo "c'è una novità" (nessun contenuto passa dal servizio)
self.addEventListener("push", e => { let m = null; try { m = e.data && e.data.json(); } catch (x) {} const t = m && m.t ? m.t : "InTurno", b = m && m.b ? m.b : "C'è una novità su InTurno. Tocca per aprire."; e.waitUntil(Promise.all([self.registration.showNotification(t, { body: b, icon: "icon-192.png", badge: "icon-192.png", tag: "inturno-push", renotify: true, data: { url: "./", apri: m && m.apri ? m.apri : "inbox" } }), inboxAdd(t, b, m && m.apri)])); });
// casella delle notifiche dell'app: anche gli avvisi arrivati ad app chiusa restano nella cronologia
function inboxAdd(t, b, apri) { return new Promise(ok => { try { const r = indexedDB.open("inturno-inbox", 1); r.onupgradeneeded = () => r.result.createObjectStore("n", { keyPath: "id", autoIncrement: true });
  r.onsuccess = () => { try { const tx = r.result.transaction("n", "readwrite"); tx.objectStore("n").add({ apri: apri || "", t: String(t).slice(0, 120), b: String(b || "").slice(0, 300), quando: Date.now(), letto: false, fonte: "push" });
    tx.oncomplete = () => { clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => ws.forEach(w => w.postMessage({ inbox: 1 }))).finally(ok); }; tx.onerror = () => ok(); } catch (x) { ok(); } }; r.onerror = () => ok(); } catch (x) { ok(); } }); }
