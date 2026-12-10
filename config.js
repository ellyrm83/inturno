// Configurazione Firebase di InTurno (progetto inturno-f5504). Non è un segreto: la protezione la fanno le regole.
window.INTURNO_FIREBASE = {
  apiKey: "AIzaSyAdakAyWRnRSfnLbIkfH4y9325J54Yq9O8",
  authDomain: "inturno-f5504.firebaseapp.com",
  projectId: "inturno-f5504",
  storageBucket: "inturno-f5504.firebasestorage.app",
  messagingSenderId: "869347358161",
  appId: "1:869347358161:web:8e9ef23c693d8986e59cf0"
};

// Avvisi ad app chiusa: indirizzo del servizio Cloudflare (vuoto = non attivo). La chiave qui sotto è quella pubblica: non è un segreto.
window.INTURNO_PUSH = { url: "https://inturno-push.e-piersantelli.workers.dev", vapid: "BBTUzMWoyTC-LeB6DTPjs3oBImgPkuVyoTTpyBMS-SmOyzkS1n76aXPTlIB76EGy9X6isGdVQN1JAViXZFVYbN0" };

// Trasferimento al nuovo indirizzo protetto: quando è pronto, scrivi qui l'indirizzo nuovo (es. "https://inturno.pages.dev").
// Finché resta vuoto non cambia niente per nessuno.
window.INTURNO_MIGRA = { nuovo: "https://inturno-k7m2q.pages.dev", vecchi: ["https://ellyrm83.github.io"], prova: true }; // prova: true = trasloco visibile solo con ?provatrasloco=1
// Privacy: titolare e contatto mostrati nell'informativa e nella schermata di consenso.
// Finché "titolare" è vuoto la schermata di consenso non compare.
window.INTURNO_PRIVACY = { titolare: "Elisa Piersantelli", email: "e.piersantelli@gmail.com", versione: "1" };
