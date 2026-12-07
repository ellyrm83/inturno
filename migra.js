/* Trasferimento dei dati di InTurno al nuovo indirizzo.
   I dati salvati sul telefono (turni, stipendio, statini, chiavi di cifratura) sono legati all'indirizzo
   dell'app: per portarli sul nuovo indirizzo ci sono due strade, entrambe solo dentro il telefono.
   1) Con un tocco: la vecchia app apre la nuova e le passa i dati direttamente (postMessage), senza server.
   2) Con il backup cifrato: si scarica il file con una password e lo si ripristina sul nuovo indirizzo. */
(function () {
  "use strict";
  const M = Object.assign({ nuovo: "", vecchi: ["https://ellyrm83.github.io"] }, window.INTURNO_MIGRA || {});
  const nuovoUrl = (M.nuovo || "").replace(/\/+$/, "");
  let nuovoOrigin = ""; try { nuovoOrigin = nuovoUrl ? new URL(nuovoUrl).origin : ""; } catch (e) {}
  const quiNuovo = !!nuovoOrigin && location.origin === nuovoOrigin;
  const quiVecchio = !!nuovoOrigin && !quiNuovo && M.vecchi.includes(location.origin);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fatto = () => { try { return localStorage.getItem("inturno.trasferito") || ""; } catch (e) { return ""; } };

  // ---------- pagina in Impostazioni → Backup e dati ----------
  window.mgHtml = function () {
    const passi = (arr) => `<ol class="mgsteps">${arr.map(x => `<li>${x}</li>`).join("")}</ol>`;
    let tocco;
    if (quiVecchio) tocco = `${fatto() ? `<p class="mgok">✓ Hai già trasferito i dati il ${esc(new Date(fatto()).toLocaleDateString("it-IT"))}. Puoi rifarlo se hai aggiunto cose nuove qui.</p>` : ""}
      ${passi(["Tocca il pulsante qui sotto e segui la procedura guidata.", "Si apre la nuova InTurno e ci entri già con il tuo account, con tutti i tuoi dati.", "Questa vecchia versione poi si chiude da sola.", "Sostituisci l'icona sulla schermata Home con quella nuova."])}
      <button class="btn" id="mggo" type="button">📲 Passa alla nuova InTurno</button>`;
    else if (quiNuovo) tocco = `<p class="muted" style="font-size:12px">Sei già al nuovo indirizzo. Per portare qui i dati, apri la <b>vecchia</b> InTurno e tocca <b>Trasferisci i miei dati con un tocco</b> in Impostazioni → Backup e dati.</p>`;
    else tocco = `<p class="muted" style="font-size:12px">Il nuovo indirizzo non è ancora attivo: appena lo sarà, qui comparirà il pulsante per trasferire tutto con un tocco.</p>`;
    return `<div class="setsec" id="mgsec"><b>📦 Trasferisci i miei dati al nuovo indirizzo</b>
      <p class="muted" style="font-size:12px;margin:2px 0 6px">Account, gruppi e statini condivisi sono online e li ritrovi entrando. Quello che è salvato <b>solo su questo telefono</b> (griglie, modifiche, ferie, stipendio e buste, foto degli statini, chiavi di cifratura) va portato al nuovo indirizzo in uno di questi due modi.</p>
      <div class="mgbox"><div class="mgt">1 · Con un tocco <span class="mgtag">consigliato</span></div>${tocco}</div>
      <div class="mgbox"><div class="mgt">2 · Con il backup cifrato</div>
        ${passi(["Qui sotto, in <b>Backup cifrato</b>, scegli una password (almeno 6 caratteri) e scrivila due volte.", "Tocca <b>Scarica backup</b> e salva il file su File o Drive.", `Apri InTurno al nuovo indirizzo${nuovoUrl ? ` (<b>${esc(nuovoUrl.replace(/^https?:\/\//, ""))}</b>)` : ""} ed entra con il tuo account.`, "Vai in <b>Impostazioni → Backup e dati → Ripristina backup</b>, scegli il file e scrivi la stessa password.", "L'app si riapre con tutti i tuoi dati."])}
        <p class="muted" style="font-size:12px">Senza la password il backup non si apre: tienila a mente.</p></div></div>`;
  };
  window.mgBind = function (root) {
    const b = root.querySelector("#mggo"); if (!b) return;
    b.onclick = () => wizard();
  };

  // ---------- procedura guidata a schermo intero (vecchio indirizzo) ----------
  function wizard() {
    const ov = document.createElement("div"); ov.className = "mgover"; document.body.appendChild(ov);
    const dots = n => `<div class="mgdots">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;
    const step = (n, html) => { ov.innerHTML = `<div class="mgcard">${dots(n)}${html}</div>`; };
    const s1 = () => { step(1, `<h3>📦 Passa alla nuova InTurno</h3>
        <p>InTurno si sposta a un <b>nuovo indirizzo più sicuro</b>, visibile solo a chi è invitato.</p>
        <p>Questa procedura porta lì <b>tutto quello che è salvato su questo telefono</b>: griglie, modifiche, ferie, stipendio e buste, statini con le foto, chiavi di cifratura. Account e gruppi sono già online.</p>
        <p class="muted">Ci vogliono un paio di minuti. I dati passano da una pagina all'altra dentro il tuo telefono, non da internet.</p>
        <div class="mgbtns"><button class="btn ghost" data-x>Più tardi</button><button class="btn" data-n>Inizia</button></div>`);
      ov.querySelector("[data-x]").onclick = () => ov.remove(); ov.querySelector("[data-n]").onclick = s2; };
    const s2 = () => { step(2, `<h3>Prima di partire</h3>
        <ol class="mgsteps"><li>Quando tocchi <b>Avanti</b> si apre la nuova InTurno e ci <b>entri già con il tuo account</b>: non serve rimettere email e password.</li>
        <li>Se compare una pagina che chiede la tua email, scrivila e inserisci il codice che ti arriva per email.</li>
        <li>Se il telefono chiede di consentire una finestra, tocca <b>Consenti</b>.</li>
        <li>Non chiudere questa pagina finché non vedi <b>✓ Fatto</b>.</li></ol>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-n>Avanti: apri il nuovo indirizzo</button></div>`);
      ov.querySelector("[data-b]").onclick = s1; ov.querySelector("[data-n]").onclick = s3; };
    const s3 = () => { step(3, `<h3>Trasferimento in corso</h3><p id="mgwmsg">Apro il nuovo indirizzo…</p><div class="mgspin"></div>
        <p class="muted" style="font-size:12px">Se non succede niente dopo l'accesso, torna qui e tocca <b>Riprova</b>.</p>
        <div class="mgbtns"><button class="btn ghost" data-r>Riprova</button><button class="btn ghost" data-x>Annulla</button></div>`);
      const msg = t => { const p = ov.querySelector("#mgwmsg"); if (p) p.innerHTML = t; };
      ov.querySelector("[data-x]").onclick = () => ov.remove(); ov.querySelector("[data-r]").onclick = () => invia(msg, s4);
      invia(msg, s4); };
    const s4 = () => { step(4, `<h3>✓ Fatto!</h3>
        <p>I tuoi dati sono al nuovo indirizzo. Questa vecchia versione adesso <b>si chiude</b> e i dati vengono cancellati da qui, così restano solo nella nuova.</p>
        <p><b>Ultimo passo:</b> togli l'icona vecchia dalla schermata Home e aggiungi quella nuova (Condividi → Aggiungi alla schermata Home).</p>
        <div class="mgbtns"><button class="btn" data-n>Apri la nuova InTurno</button></div>`);
      ov.querySelector("[data-n]").onclick = () => { location.href = nuovoUrl + "/"; }; };
    s1();
  }
  window.mgWizard = wizard;

  // dopo il trasferimento: cancella i dati da questo indirizzo e chiude la vecchia app
  async function ritira() {
    try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith("turni.") || k.startsWith("inturno.")) && k !== "inturno.trasferito") ks.push(k); } ks.forEach(k => localStorage.removeItem(k)); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    for (const db of ["inturno-statini", "inturno-bk", "inturno-ccnl", "firebaseLocalStorageDb"]) { try { indexedDB.deleteDatabase(db); } catch (e) {} }
    try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
  }
  function chiusa() {
    const ov = document.createElement("div"); ov.className = "mgover solid";
    ov.innerHTML = `<div class="mgcard"><h3>InTurno si è spostata</h3><p>Questa è la vecchia versione e non si usa più: i tuoi dati sono al nuovo indirizzo.</p>
      <div class="mgbtns"><button class="btn" id="mgopen">Apri la nuova InTurno</button></div>
      <p class="muted" style="font-size:12px">Ricordati di sostituire l'icona sulla schermata Home con quella nuova.</p></div>`;
    const put = () => { document.body.appendChild(ov); ov.querySelector("#mgopen").onclick = () => { location.href = nuovoUrl + "/"; }; };
    if (document.body) put(); else addEventListener("DOMContentLoaded", put);
  }

  // ---------- lato vecchio: apre il nuovo e gli passa i dati ----------
  function invia(msg, onDone) {
    const w = window.open(nuovoUrl + "/?ricevi=1", "_blank");
    if (!w) { msg("Il telefono ha bloccato la nuova finestra: tocca di nuovo il pulsante e scegli <b>Consenti</b>."); return; }
    msg("Si è aperto il nuovo indirizzo: entra con il tuo account e torna qui se serve. Aspetto che sia pronto…");
    let inviato = false;
    const onMsg = async ev => {
      if (ev.origin !== nuovoOrigin || ev.source !== w || !ev.data || typeof ev.data !== "object") return;
      if (ev.data.t === "inturno-pronto" && !inviato) {
        inviato = true; msg("Preparo i dati…");
        try { const o = await window.bkCollect(true);
          // passo anche l'accesso, così sul nuovo indirizzo entri già nella tua pagina
          let au = null; try { const u = firebase.auth().currentUser; if (u) au = u.toJSON(); } catch (e) {}
          w.postMessage({ t: "inturno-dati", o, au, k: (window.INTURNO_FIREBASE || {}).apiKey || "" }, nuovoOrigin); msg("Dati inviati, aspetto la conferma…"); }
        catch (e) { inviato = false; msg("Non sono riuscita a preparare i dati: usa il backup cifrato qui sotto."); }
      }
      if (ev.data.t === "inturno-ricevuto") {
        try { localStorage.setItem("inturno.trasferito", new Date().toISOString()); } catch (e) {}
        removeEventListener("message", onMsg);
        await ritira();
        if (onDone) onDone(); else msg(`<span class="mgok">✓ Fatto! I tuoi dati sono al nuovo indirizzo.</span>`);
      }
    };
    addEventListener("message", onMsg);
  }

  // ---------- lato nuovo: riceve i dati dalla vecchia app ----------
  if (quiNuovo && /[?&]ricevi=1/.test(location.search) && window.opener) {
    const ov = document.createElement("div"); ov.className = "mgover";
    ov.innerHTML = `<div class="mgcard"><b>📦 Trasferimento dei dati</b><p id="mgst">Collegamento con la vecchia InTurno…</p></div>`;
    const show = () => document.body && !ov.isConnected && document.body.appendChild(ov);
    if (document.body) show(); else addEventListener("DOMContentLoaded", show);
    const st = t => { const p = ov.querySelector("#mgst"); if (p) p.innerHTML = t; };
    let ok = false;
    const ping = setInterval(() => { try { window.opener && window.opener.postMessage({ t: "inturno-pronto" }, "*"); } catch (e) {} }, 800);
    setTimeout(() => { if (!ok) { clearInterval(ping); st("Non ricevo i dati dalla vecchia app. Torna lì e tocca di nuovo il pulsante, oppure usa il backup cifrato."); } }, 120000);
    addEventListener("message", async ev => {
      if (ok || !M.vecchi.includes(ev.origin) || ev.source !== window.opener || !ev.data || ev.data.t !== "inturno-dati") return;
      ok = true; clearInterval(ping);
      const o = ev.data.o;
      if (!o || o.app !== "InTurno") { st("I dati ricevuti non sono validi: non ho cambiato niente."); return; }
      let gia = false; try { gia = !!localStorage.getItem("turni.profilo"); } catch (e) {}
      if (gia && !confirm("Su questo indirizzo ci sono già dei dati. Li sostituisco con quelli della vecchia app?")) { st("Trasferimento annullato: non ho cambiato niente."); return; }
      try { await window.bkRestore(o); }
      catch (e) { st("Qualcosa non è andato: prova con il backup cifrato."); return; }
      // accesso diretto: se qui non sei ancora entrata, uso la stessa sessione della vecchia app
      try {
        const myKey = (window.INTURNO_FIREBASE || {}).apiKey || "", au = ev.data.au;
        let cur = null; try { cur = firebase.auth().currentUser; } catch (e) {}
        if (au && au.uid && ev.data.k === myKey && (!cur || cur.uid === au.uid)) localStorage.setItem(`firebase:authUser:${myKey}:[DEFAULT]`, JSON.stringify(au));
      } catch (e) {}
      try { window.opener.postMessage({ t: "inturno-ricevuto" }, ev.origin); } catch (e) {}
      st(`<span class="mgok">✓ Dati arrivati!</span><br>Ti porto nella tua pagina…`);
      setTimeout(() => { location.replace(location.pathname); }, 1500);
    });
  }

  // ---------- avviso in alto sulla vecchia app ----------
  if (quiVecchio && fatto()) chiusa();
  if (quiVecchio && !fatto()) {
    const bar = () => {
      if (document.getElementById("mgbar")) return;
      const d = document.createElement("div"); d.id = "mgbar";
      d.innerHTML = `<span>📦 C'è la nuova InTurno, più sicura: passaci con un tocco, con tutti i tuoi dati.</span><button type="button">Passa alla nuova</button>`;
      d.querySelector("button").onclick = () => wizard();
      document.body.prepend(d);
    };
    if (document.body) bar(); else addEventListener("DOMContentLoaded", bar);
  }
})();
