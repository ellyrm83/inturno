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
  // fase di prova: il trasloco compare nella vecchia app solo a chi apre una volta il link con ?provatrasloco=1
  let inProva = false; try { if (/[?&]provatrasloco=1/.test(location.search)) localStorage.setItem("inturno.provaTrasloco", "1"); inProva = !!localStorage.getItem("inturno.provaTrasloco"); } catch (e) {}
  // in prova lo vede anche la proprietaria (window.__isOwner arriva dopo l'accesso)
  const vecchioBase = !!nuovoOrigin && !quiNuovo && M.vecchi.includes(location.origin);
  let quiVecchio = vecchioBase && (!M.prova || inProva);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const suHome = (() => { try { return !!(navigator.standalone || matchMedia("(display-mode: standalone)").matches); } catch (e) { return false; } })();
  // il tipo di telefono lo sceglie la persona (proposto quello riconosciuto): così la guida è quella giusta
  const iOSauto = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let iOS = iOSauto; try { const t = localStorage.getItem("inturno.telefono"); if (t) iOS = t === "iphone"; } catch (e) {}
  const sceltaTel = titolo => `<h3>${titolo || "Che telefono hai?"}</h3><p>Scegli il tuo telefono: ti mostro la guida giusta, passo per passo.</p>
    <div class="mgtel"><button type="button" class="mgtb ${iOSauto ? "mgsug" : ""}" data-tel="iphone"><b>📱</b><span>iPhone</span></button><button type="button" class="mgtb ${!iOSauto ? "mgsug" : ""}" data-tel="android"><b>🤖</b><span>Android</span><small>Samsung, Xiaomi, Pixel…</small></button></div>`;
  const legaTel = (root, onScelta) => root.querySelectorAll("[data-tel]").forEach(b => b.onclick = () => { iOS = b.dataset.tel === "iphone"; try { localStorage.setItem("inturno.telefono", b.dataset.tel); } catch (e) {} onScelta(); });
  const istrNotif = () => iOS
    ? `<div class="mgfig"><b class="ic">🔔</b><span>Tocca <b>Attiva le notifiche</b> e poi <b>Consenti</b>. Su iPhone funzionano solo aprendo InTurno <b>dall'icona sulla schermata Home</b>.</span></div>`
    : `<div class="mgfig"><b class="ic">🔔</b><span>Tocca <b>Attiva le notifiche</b> e poi <b>Consenti</b>.</span></div>`;
  const istrHome = () => iOS
    ? `<div class="mgfig"><b class="ic">1</b><span>In basso tocca <b>Condividi</b> (il quadrato con la freccia in su).</span></div>
       <div class="mgfig"><b class="ic">2</b><span>Scorri e tocca <b>Aggiungi alla schermata Home</b>, poi <b>Aggiungi</b>.</span></div>
       <div class="mgfig"><b class="ic">3</b><span>Chiudi Safari e apri InTurno <b>dalla nuova icona</b>.</span></div>`
    : `<div class="mgfig"><b class="ic">1</b><span>Tocca il menu del browser (i tre puntini in alto).</span></div>
       <div class="mgfig"><b class="ic">2</b><span>Tocca <b>Installa app</b> oppure <b>Aggiungi a schermata Home</b>.</span></div>
       <div class="mgfig"><b class="ic">3</b><span>Apri InTurno <b>dalla nuova icona</b>.</span></div>`;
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
    b.onclick = () => avvia();
  };
  const avvia = () => (suHome ? wizardHome() : wizard());

  // ---------- backup obbligatorio prima del trasloco ----------
  async function salvaBackup(p1) { const o = await window.bkCollect(true);
    try { const u = firebase.auth().currentUser; if (u) { o.au = u.toJSON(); o.auk = (window.INTURNO_FIREBASE || {}).apiKey || ""; } } catch (e) {}
    const data = await window.bkEncrypt(o, p1); const dl = window.dlFallback();
    await dl.save({ filename: `InTurno-trasloco-${new Date().toISOString().slice(0, 10)}.json`, data, mimeType: "application/json" });
    try { localStorage.setItem("inturno.ultimoBackup", new Date().toISOString()); localStorage.setItem("inturno.mgBackup", new Date().toISOString()); } catch (e) {} }
  const pwBox = () => `<div class="mgpw"><input type="text" id="mgp1" placeholder="Password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><input type="text" id="mgp2" placeholder="Ripeti la password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>`;

  // ---------- procedura guidata per chi usa l'icona sulla schermata Home ----------
  // Le app aggiunte alla Home hanno una memoria tutta loro: i dati passano con un file protetto da password,
  // e la nuova app va salvata di nuovo sulla schermata Home.
  function wizardHome() {
    const ov = document.createElement("div"); ov.className = "mgover"; document.body.appendChild(ov);
    const N = 6, dots = n => `<div class="mgdots">${Array.from({ length: N }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>`;
    const step = (n, html) => { ov.innerHTML = `<div class="mgcard">${dots(n)}${html}</div>`; ov.scrollTop = 0; };
    const nuovoTxt = esc(nuovoUrl.replace(/^https?:\/\//, ""));
    let salvato = false;
    const s1 = () => { step(1, `<h3>📦 InTurno cambia casa</h3>
        <p>InTurno si sposta a un <b>nuovo indirizzo più sicuro</b>, che può aprire solo chi è invitato.</p>
        <p>Poiché usi InTurno dall'<b>icona sulla schermata Home</b>, il trasloco si fa in 4 passi, e ti guido io:</p>
        <ol class="mgsteps"><li><b>Salvi i tuoi dati</b> in un file protetto da una password.</li><li><b>Apri la nuova InTurno</b> e la <b>salvi di nuovo sulla schermata Home</b>.</li><li>Dalla nuova icona <b>ricarichi il file</b> e <b>attivi le notifiche</b>.</li><li>Togli la vecchia icona.</li></ol>
        <p class="muted">Ci vogliono circa 3 minuti. Account e gruppi sono già online: si ritrovano entrando.</p>
        <div class="mgbtns"><button class="btn" data-n>Iniziamo</button></div>`);
      ov.querySelector("[data-n]").onclick = s1t; };
    const s1t = () => { step(2, sceltaTel() + `<div class="mgbtns"><button class="btn ghost" data-b>Indietro</button></div>`); ov.querySelector("[data-b]").onclick = s1; legaTel(ov, s2); };
    const s2 = () => { step(3, `<h3>1 · Salva i tuoi dati</h3>
        <p>Inventa adesso una password (almeno 6 caratteri) per proteggere il file: <b>la vedi mentre la scrivi</b>, così sei sicuro di cosa hai messo. Se il telefono propone una «password complessa», non usarla. <b>Non è quella del tuo account</b>: serve solo per il trasloco e <b>ti servirà tra un minuto</b> per riaprire il file nella nuova app.</p>
        <div class="mgpw"><input type="text" id="mgp1" placeholder="Password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><input type="text" id="mgp2" placeholder="Ripeti la password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
        <p class="muted" style="font-size:12px">Quando tocchi il pulsante si apre la finestra di condivisione: scegli <b>${iOS ? "Salva su File" : "Salva / Download"}</b> e poi <b>Salva</b>.</p>
        <div class="mgmsg" id="mgm"></div>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-s>💾 Salva i miei dati</button></div>`);
      const m = t => { const e = ov.querySelector("#mgm"); if (e) e.innerHTML = t; };
      ov.querySelector("[data-b]").onclick = s1t;
      ov.querySelector("[data-s]").onclick = async () => { const p1 = ov.querySelector("#mgp1").value, p2 = ov.querySelector("#mgp2").value;
        if (p1.length < 6) return m("Scegli una password di almeno 6 caratteri."); if (p1 !== p2) return m("Le due password non coincidono.");
        m("Preparo il file…");
        try { const o = await window.bkCollect(true);
          // dentro il file (cifrato con la password) viaggia anche l'accesso: nella nuova app non servono email e password
          try { const u = firebase.auth().currentUser; if (u) { o.au = u.toJSON(); o.auk = (window.INTURNO_FIREBASE || {}).apiKey || ""; } } catch (e) {}
          const data = await window.bkEncrypt(o, p1); const dl = window.dlFallback();
          await dl.save({ filename: `InTurno-trasloco-${new Date().toISOString().slice(0, 10)}.json`, data, mimeType: "application/json" });
          salvato = true; try { localStorage.setItem("inturno.ultimoBackup", new Date().toISOString()); localStorage.setItem("inturno.mgBackup", new Date().toISOString()); } catch (e) {} s3();
        } catch (e) { m(e && e.code === "declined" ? "Salvataggio annullato: tocca di nuovo il pulsante e scegli dove salvare il file." : "Non sono riuscita a creare il file: riprova."); } }; };
    const s3 = () => { step(4, `<h3>2 · Apri la nuova InTurno e salvala sulla Home</h3>
        <p class="mgok">✓ File salvato.</p>
        <p>Ora tocca il pulsante: la nuova InTurno si apre ${iOS ? "in <b>Safari</b>" : "nel browser"} (<b>${nuovoTxt}</b>).</p>
        <p>Poi <b>salvala sulla schermata Home</b>, così:</p>${istrHome()}
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-o>Apri la nuova InTurno</button></div>
        <p class="muted" style="font-size:12px">Dopo, torna qui dalla vecchia icona per l'ultimo passo.</p>`);
      ov.querySelector("[data-b]").onclick = s2;
      ov.querySelector("[data-o]").onclick = () => { try { localStorage.setItem("inturno.traslocoInCorso", new Date().toISOString()); } catch (e) {} window.open(nuovoUrl + "/?arrivo=1", "_blank"); setTimeout(s4, 600); }; };
    const s4 = () => { step(5, `<h3>3 · Ricarica i tuoi dati nella nuova app</h3>
        <p>Apri la nuova InTurno <b>dalla nuova icona</b> sulla schermata Home: ti accoglie una guida.</p>
        <div class="mgfig"><b class="ic">📂</b><span>Tocca <b>Scegli il file</b> e prendi <b>InTurno-trasloco</b> da ${iOS ? "File" : "Download"}.</span></div>
        <div class="mgfig"><b class="ic">🔑</b><span>Scrivi la <b>stessa password</b> di prima.</span></div>
        <div class="mgfig"><b class="ic">✓</b><span>L'app si riapre con tutti i tuoi dati e sei <b>già dentro con il tuo account</b>: non serve rimettere email e password.</span></div>
        ${istrNotif()}
        <p>Hai ritrovato i tuoi dati e attivato le notifiche nella nuova app?</p>
        <div class="mgbtns"><button class="btn ghost" data-b>Non ancora</button><button class="btn" data-ok>Sì, li ho ritrovati</button></div>`);
      ov.querySelector("[data-b]").onclick = s3; ov.querySelector("[data-ok]").onclick = s5; };
    const s5 = () => { step(6, `<h3>4 · Togli la vecchia icona</h3>
        <p>Perfetto! Adesso svuoto questa vecchia versione, così i tuoi dati restano solo nella nuova.</p>
        <div class="mgfig"><b class="ic">👆</b><span>Poi ${iOS ? "tieni premuta la <b>vecchia icona</b> e scegli <b>Rimuovi app</b> → <b>Elimina dalla schermata Home</b>" : "tieni premuta la <b>vecchia icona</b> e scegli <b>Rimuovi</b>"}.</span></div>
        <p class="muted" style="font-size:12px">Il file del trasloco puoi tenerlo come copia di sicurezza: senza password non si apre.</p>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-ok>Svuota e chiudi la vecchia</button></div>`);
      ov.querySelector("[data-b]").onclick = s4;
      ov.querySelector("[data-ok]").onclick = async () => { try { localStorage.setItem("inturno.trasferito", new Date().toISOString()); } catch (e) {} await ritira(); ov.remove(); chiusa(); }; };
    // chi torna a metà strada riprende dall'ultimo passo
    let inCorso = ""; try { inCorso = localStorage.getItem("inturno.traslocoInCorso") || ""; } catch (e) {}
    if (inCorso) s4(); else s1();
  }

  // ---------- procedura guidata a schermo intero (vecchio indirizzo) ----------
  function wizard() {
    const ov = document.createElement("div"); ov.className = "mgover"; document.body.appendChild(ov);
    const dots = n => `<div class="mgdots">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;
    const step = (n, html) => { ov.innerHTML = `<div class="mgcard">${dots(n)}${html}</div>`; };
    const s1 = () => { step(1, `<h3>📦 Passa alla nuova InTurno</h3>
        <p>InTurno si sposta a un <b>nuovo indirizzo più sicuro</b>, visibile solo a chi è invitato.</p>
        <p>Questa procedura porta lì <b>tutto quello che è salvato su questo telefono</b>: griglie, modifiche, ferie, stipendio e buste, statini con le foto, chiavi di cifratura. Account e gruppi sono già online.</p>
        <p class="muted">Ci vogliono un paio di minuti. Prima salvi una <b>copia di sicurezza</b> dei tuoi dati, poi passano da una pagina all'altra dentro il tuo telefono, non da internet.</p>
        <div class="mgbtns"><button class="btn" data-n>Inizia</button></div>`);
      ov.querySelector("[data-n]").onclick = sb; };
    const sb = () => { step(2, `<h3>1 · Salva una copia dei tuoi dati</h3>
        <p>È <b>obbligatoria</b>: se qualcosa va storto nel passaggio, con questo file recuperi tutto. Inventa una password (almeno 6 caratteri) e <b>tienila a mente</b>. Non è quella del tuo account.</p>${pwBox()}
        <p class="muted" style="font-size:12px">Quando tocchi il pulsante scegli <b>${iOS ? "Salva su File" : "Salva / Download"}</b> e poi <b>Salva</b>.</p><div class="mgmsg" id="mgm"></div>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-s>💾 Salva la copia</button></div>`);
      const m = t => { const e = ov.querySelector("#mgm"); if (e) e.innerHTML = t; };
      ov.querySelector("[data-b]").onclick = s1;
      ov.querySelector("[data-s]").onclick = async () => { const p1 = ov.querySelector("#mgp1").value, p2 = ov.querySelector("#mgp2").value;
        if (p1.length < 6) return m("Scegli una password di almeno 6 caratteri."); if (p1 !== p2) return m("Le due password non coincidono.");
        m("Preparo il file…"); try { await salvaBackup(p1); s2(); } catch (e) { m(e && e.code === "declined" ? "Salvataggio annullato: tocca di nuovo il pulsante e scegli dove salvare il file." : "Non sono riuscita a creare il file: riprova."); } }; };
    const s2 = () => { step(3, `<h3>2 · Passa alla nuova</h3><p class="mgok">✓ Copia salvata.</p>
        <ol class="mgsteps"><li>Quando tocchi <b>Avanti</b> si apre la nuova InTurno e ci <b>entri già con il tuo account</b>: non serve rimettere email e password.</li>
        <li>Se il telefono chiede di consentire una finestra, tocca <b>Consenti</b>.</li>
        <li>Non chiudere questa pagina finché non vedi <b>✓ Fatto</b>.</li></ol>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn" data-n>Avanti: apri il nuovo indirizzo</button></div>`);
      ov.querySelector("[data-b]").onclick = sb; ov.querySelector("[data-n]").onclick = s3; };
    const s3 = () => { step(4, `<h3>Trasferimento in corso</h3><p id="mgwmsg">Apro il nuovo indirizzo…</p><div class="mgspin"></div>
        <p class="muted" style="font-size:12px">Se non succede niente dopo l'accesso, torna qui e tocca <b>Riprova</b>.</p>
        <div class="mgbtns"><button class="btn ghost" data-b>Indietro</button><button class="btn ghost" data-r>Riprova</button></div>`);
      const msg = t => { const p = ov.querySelector("#mgwmsg"); if (p) p.innerHTML = t; };
      ov.querySelector("[data-b]").onclick = s2; ov.querySelector("[data-r]").onclick = () => invia(msg, s4);
      invia(msg, s4); };
    const s4 = () => { step(5, `<h3>✓ Fatto!</h3>
        <p>I tuoi dati sono al nuovo indirizzo. Questa vecchia versione adesso <b>si chiude</b> e i dati vengono cancellati da qui, così restano solo nella nuova.</p>
        <p><b>Ultimo passo:</b> togli l'icona vecchia dalla schermata Home e aggiungi quella nuova (Condividi → Aggiungi alla schermata Home).</p>
        <div class="mgbtns"><button class="btn" data-n>Apri la nuova InTurno</button></div>`);
      ov.querySelector("[data-n]").onclick = () => { location.href = nuovoUrl + "/"; }; };
    let bk = ""; try { bk = localStorage.getItem("inturno.mgBackup") || ""; } catch (e) {} if (bk) s2(); else s1();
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

  // ---------- nuova app: benvenuto e ripristino del file del trasloco ----------
  if (quiNuovo && !/[?&]ricevi=1/.test(location.search)) {
    let haDati = false; try { haDati = !!localStorage.getItem("turni.profilo"); } catch (e) {}
    let vista = false; try { vista = !!localStorage.getItem("inturno.benvenuto"); } catch (e) {}
    if (!haDati && !vista) {
      const ov = document.createElement("div"); ov.className = "mgover solid";
      const card = html => { ov.innerHTML = `<div class="mgcard">${html}</div>`; };
      const fine = () => { try { localStorage.setItem("inturno.benvenuto", "1"); } catch (e) {} ov.remove(); };
      const salvaHome = () => card(`<h3>👋 Benvenuto nella nuova InTurno</h3>
          <p>Prima di tutto <b>salva l'app sulla schermata Home</b>: è da lì che la userai d'ora in poi.</p>${istrHome()}
          <p class="muted" style="font-size:12px">Se l'hai già salvata e la stai aprendo dall'icona, oppure usi InTurno solo dal browser, vai avanti.</p>
          <div class="mgbtns"><button class="btn ghost" data-skip>Vai avanti</button></div>`);
      const ripristina = () => { card(`<h3>👋 Benvenuto nella nuova InTurno</h3>
          <p>Hai il file del trasloco (<b>InTurno-trasloco…</b>)? Ricaricalo qui e ritrovi tutti i tuoi dati.</p>
          <div class="mgfig"><b class="ic">📂</b><label class="btn" for="mgf" style="flex:1;text-align:center">Scegli il file</label><input type="file" id="mgf" accept=".json,.inturno,application/json" hidden></div>
          <div class="mgpw" id="mgpwbox" style="display:none"><input type="text" id="mgpin" placeholder="La password del file" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn" id="mgapri">Apri e ripristina</button></div>
          <div class="mgmsg" id="mgm"></div>
          <div class="mgbtns"><button class="btn ghost" data-new>Sono nuovo: non ho dati da portare</button></div>`);
        const m = t => { const e = ov.querySelector("#mgm"); if (e) e.innerHTML = t; };
        ov.querySelector("[data-new]").onclick = () => { try { localStorage.setItem("inturno.notifDaAttivare", "1"); } catch (er) {} fine(); };
        ov.querySelector("#mgf").onchange = async e => { const f = e.target.files[0]; if (!f) return; let o = null; try { o = JSON.parse(await f.text()); } catch (er) {}
          if (!o || o.app !== "InTurno") return m("Questo file non è di InTurno: scegli il file <b>InTurno-trasloco</b>.");
          const fatto2 = async x => { await window.bkRestore(x); try { localStorage.setItem("inturno.benvenuto", "1"); localStorage.setItem("inturno.notifDaAttivare", "1"); } catch (er) {}
            // accesso portato dal file: entri senza email e password
            let entrato = false; try { const myKey = (window.INTURNO_FIREBASE || {}).apiKey || ""; let cur = null; try { cur = firebase.auth().currentUser; } catch (er) {}
              if (x.au && x.au.uid && x.auk === myKey && (!cur || cur.uid === x.au.uid)) { localStorage.setItem(`firebase:authUser:${myKey}:[DEFAULT]`, JSON.stringify(x.au)); entrato = true; } } catch (er) {}
            m(`<span class="mgok">✓ Dati ripristinati!</span> ${entrato ? "Entri già con il tuo account." : "Ora entra con la tua email e la password del tuo account (se non la ricordi, tocca «Password dimenticata»)."}`); setTimeout(() => location.replace(location.pathname), 1500); };
          if (!o.cifrato) return fatto2(o);
          const quando = o.quando ? new Date(o.quando).toLocaleString("it-IT", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
          m(`File scelto: <b>${esc(f.name)}</b>${quando ? ` · creato il ${esc(quando)}` : ""}. Se non è quello di oggi, scegli quello giusto.`);
          ov.querySelector("#mgpwbox").style.display = ""; ov.querySelector("#mgpin").focus();
          ov.querySelector("#mgapri").onclick = async () => { try { const pw = ov.querySelector("#mgpin").value; let x; try { x = await window.bkDecrypt(o, pw); } catch (e1) { x = await window.bkDecrypt(o, pw.trim()); } m("Ripristino…"); await fatto2(x); } catch (er) { m("Password sbagliata. Controlla maiuscole e minuscole e che il file sia quello creato oggi. Se non la ricordi, rifai il passo «Salva i miei dati» nella vecchia app: i tuoi dati lì sono ancora tutti al loro posto."); } }; }; };
      const dopoTel = () => { if (!suHome) { salvaHome(); ov.querySelector("[data-skip]").onclick = ripristina; } else ripristina(); };
      const show = () => { if (!document.body) return; document.body.appendChild(ov); card(sceltaTel("👋 Benvenuto nella nuova InTurno")); legaTel(ov, dopoTel); };
      if (document.body) show(); else addEventListener("DOMContentLoaded", show);
    }
  }

  // ---------- nuova app: ultimo passo, attivare le notifiche ----------
  if (quiNuovo) { let da = ""; try { da = localStorage.getItem("inturno.notifDaAttivare") || ""; } catch (e) {}
    const giaOk = typeof Notification !== "undefined" && Notification.permission === "granted";
    if (da && giaOk) { try { localStorage.removeItem("inturno.notifDaAttivare"); } catch (e) {} }
    else if (da) setTimeout(() => { if (!document.body || document.querySelector(".mgover")) return;
      const ov = document.createElement("div"); ov.className = "mgover";
      ov.innerHTML = `<div class="mgcard"><h3>🔔 Ultimo passo: attiva le notifiche</h3>
        <p>Il telefono autorizza le notifiche app per app: nella nuova InTurno vanno <b>attivate di nuovo</b>, altrimenti non ti arrivano avvisi di stesso volo, inviti, bacheca e compleanni.</p>${istrNotif()}
        <div class="mgmsg" id="mgnm"></div>
        <div class="mgbtns"><button class="btn ghost" data-l>Più tardi</button><button class="btn" data-a>🔔 Attiva le notifiche</button></div></div>`;
      document.body.appendChild(ov); const m = t => { const e = ov.querySelector("#mgnm"); if (e) e.innerHTML = t; };
      ov.querySelector("[data-l]").onclick = () => ov.remove();
      ov.querySelector("[data-a]").onclick = async () => { if (typeof Notification === "undefined" || !("serviceWorker" in navigator)) { m(iOS ? "Su iPhone si attivano solo aprendo InTurno <b>dall'icona sulla schermata Home</b>: aprila da lì e riprova." : "Questo browser non supporta le notifiche: prova con Chrome."); return; }
        m("Attivo…"); const r = window.inturnoNotifiche ? await Promise.race([window.inturnoNotifiche(), new Promise(ok => setTimeout(() => ok(Notification.permission === "granted"), 10000))]) : (await Notification.requestPermission()) === "granted";
        if (r) { try { localStorage.removeItem("inturno.notifDaAttivare"); } catch (e) {} m(`<span class="mgok">✓ Notifiche attive!</span>`); setTimeout(() => ov.remove(), 1500); }
        else m("Permesso non concesso: puoi attivarle più tardi da <b>Impostazioni → Notifiche</b>" + (iOS ? " (o dalle Impostazioni dell'iPhone → Notifiche → InTurno)." : ".")); }; }, 4000); }

  // ---------- avviso in alto sulla vecchia app ----------
  if (quiVecchio && fatto()) chiusa();
  if (vecchioBase && !quiVecchio && !fatto()) { let n = 0; const t = setInterval(() => { if (window.__isOwner) { clearInterval(t); quiVecchio = true; mostraBar(); } else if (++n > 60) clearInterval(t); }, 1000); }
  function mostraBar() {
    const bar = () => {
      if (document.getElementById("mgbar")) return;
      const d = document.createElement("div"); d.id = "mgbar";
      d.innerHTML = `<span>📦 C'è la nuova InTurno, più sicura: ${suHome ? "ti guido nel trasloco, con tutti i tuoi dati" : "passaci con un tocco, con tutti i tuoi dati"}.</span><button type="button">Passa alla nuova</button>`;
      d.querySelector("button").onclick = () => avvia();
      document.body.prepend(d);
    };
    if (document.body) bar(); else addEventListener("DOMContentLoaded", bar);
    // schermata grande, obbligatoria: nella vecchia app non si va avanti senza passare alla nuova
    const obbl = () => { if (document.getElementById("mgobb") || fatto()) return; const o = document.createElement("div"); o.id = "mgobb";
      o.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(30,20,15,.72);display:flex;align-items:center;justify-content:center;padding:18px;backdrop-filter:blur(3px)";
      o.innerHTML = `<div style="background:#fff;border-radius:22px;max-width:420px;width:100%;padding:24px 20px;text-align:center;box-shadow:0 12px 40px #0005;font-family:inherit">
        <div style="font-size:54px;line-height:1">📦</div><h2 style="margin:8px 0 6px;font-size:22px">InTurno ha cambiato casa</h2>
        <p style="margin:0 0 14px;color:#5a504a;line-height:1.45">C'è la <b>nuova InTurno</b>, più sicura. Questa versione <b>è chiusa</b>: i tuoi dati vecchi li puoi ancora guardare, ma <b>per aggiungerne di nuovi devi passare alla nuova</b>.<br>Prima salvi una <b>copia di sicurezza</b> dei tuoi dati, poi il passaggio porta con te <b>tutto</b>: turni, modifiche, stipendio, statini. Dura 2 minuti.</p>
        <button type="button" data-mgv style="width:100%;font-size:18px;font-weight:700;padding:15px;border:0;border-radius:14px;background:#b3261e;color:#fff">Passa alla nuova InTurno</button>
        <button type="button" data-mgl style="width:100%;margin-top:10px;font-size:15px;padding:12px;border:1px solid #d9cfc8;border-radius:14px;background:#fff;color:#5a504a">👀 Guarda solo i dati vecchi</button>
        <p style="margin:8px 0 0;font-size:12px;color:#8a7f78">Qui puoi solo guardare: i dati nuovi si aggiungono solo nella nuova InTurno.</p>
        <p style="margin:12px 0 0;font-size:12px;color:#8a7f78">Hai bisogno di aiuto? Scrivi a Elisa.</p></div>`;
      o.querySelector("[data-mgv]").onclick = () => { o.remove(); avvia(); };
      o.querySelector("[data-mgl]").onclick = () => { o.remove(); solaLettura(); };
      document.body.appendChild(o); };
    // sola lettura: si guardano i dati vecchi, ma non se ne aggiungono di nuovi
    let slOn = false;
    const fuori = el => !el.closest("#mgobb,#mgbar,.mgover,#mgro,#mgsec");
    const avviso = () => { if (document.getElementById("mgro")) return; const a = document.createElement("div"); a.id = "mgro";
      a.style.cssText = "position:fixed;inset:0;z-index:2147483001;background:rgba(30,20,15,.6);display:flex;align-items:center;justify-content:center;padding:18px";
      a.innerHTML = `<div style="background:#fff;border-radius:20px;max-width:400px;width:100%;padding:22px 18px;text-align:center;box-shadow:0 12px 40px #0005">
        <div style="font-size:44px;line-height:1">🔒</div><h3 style="margin:8px 0 6px">Qui puoi solo guardare</h3>
        <p style="margin:0 0 14px;color:#5a504a;line-height:1.45">I dati nuovi si possono aggiungere <b>solo nella nuova InTurno</b>: se li metti qui restano in questa versione vecchia e non li ritrovi.</p>
        <button type="button" data-v style="width:100%;font-size:17px;font-weight:700;padding:14px;border:0;border-radius:14px;background:#b3261e;color:#fff">Passa alla nuova InTurno</button>
        <button type="button" data-c style="width:100%;margin-top:8px;font-size:15px;padding:11px;border:1px solid #d9cfc8;border-radius:14px;background:#fff;color:#5a504a">Continua a guardare</button></div>`;
      a.querySelector("[data-v]").onclick = () => { a.remove(); avvia(); }; a.querySelector("[data-c]").onclick = () => a.remove(); document.body.appendChild(a); };
    const AZ = /salva|aggiung|conferma|carica|crea|invia|condivid|ripristin|elimin|cancell|svuota|modific|registra|applica|approv|nega|unisci|invita|➕|💾|📷|📲|✓|✔/i;
    function solaLettura() { if (slOn) return; slOn = true;
      // ogni pulsante che aggiunge o cambia dati, e ogni scelta di file, apre l'avviso
      document.addEventListener("click", ev => { const t = ev.target; if (!t || !t.closest || !fuori(t)) return;
        const f = t.closest('input[type="file"],label'); const fi = f && (f.matches('input[type="file"]') ? f : f.querySelector('input[type="file"]'));
        const b = t.closest("button,[role=button],.btn,.chip,.mini"); const txt = b ? (b.innerText || b.textContent || "") + " " + (b.title || "") : "";
        if (fi || (b && AZ.test(txt))) { ev.preventDefault(); ev.stopImmediatePropagation(); avviso(); } }, true);
      // e se si prova a scrivere nei campi
      document.addEventListener("change", ev => { const t = ev.target; if (t && t.closest && fuori(t) && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && !/search/i.test(t.type || "")) { ev.stopImmediatePropagation(); avviso(); } }, true);
      // barra fissa in alto
      const bar = document.getElementById("mgbar"); if (bar) { const sp = bar.querySelector("span"); if (sp) sp.innerHTML = "🔒 <b>Sola lettura</b>: i dati nuovi si aggiungono solo nella nuova InTurno."; } }
    const dopo = () => setTimeout(obbl, 50);
    if (document.body) dopo(); else addEventListener("DOMContentLoaded", dopo);
    // ogni volta che si rientra nell'app, se il trasloco non è fatto, torna la schermata
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !document.querySelector(".mgover")) setTimeout(obbl, 800); });
  }
  if (quiVecchio && !fatto()) mostraBar();
})();
