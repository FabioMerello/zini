/* =========================================================
   common.js – Funzioni condivise da tutte le pagine
   (dati, foto, link, tema chiaro/scuro, social, statistiche)
   Va caricato dopo config.js e prima degli script della pagina.
   ========================================================= */

// Dati passati dalle pagine generate da tools/genera.py (window.PAGE), altrimenti vuoti
const PAGINA = window.PAGE || {};
const PLACEHOLDER = "img/placeholder.jpg";
const DATA_URL = "data/locali.json";

/* ---------- Utilità ---------- */

// Crea un elemento con classe e testo (textContent: sicuro anche con testi esterni)
function crea(tag, classe, testo) {
  const nodo = document.createElement(tag);
  if (classe) nodo.className = classe;
  if (testo !== undefined) nodo.textContent = testo;
  return nodo;
}

// 9.5 -> "9,5"
function formattaVoto(voto) {
  return Number(voto).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formattaData(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

// Minuscolo e senza accenti, per la ricerca
function normalizza(testo) {
  return String(testo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Testo -> indirizzo pulito ("Forlì" -> "forli"). DEVE restare uguale a slug() di tools/genera.py
function slug(testo) {
  return normalizza(testo).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Accetta un ID YouTube oppure un link (watch?v=, youtu.be/, shorts/) e restituisce l'ID
function estraiIdYoutube(valore) {
  if (!valore) return null;
  const v = String(valore).trim();
  if (/^[\w-]{6,20}$/.test(v)) return v;
  const m = v.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{6,20})/);
  return m ? m[1] : null;
}

/* ---------- Indirizzi delle pagine ---------- */

function urlLocale(l) {
  return l.slug ? `locale/${l.slug}.html` : `locale.html?id=${encodeURIComponent(l.id)}`;
}
function urlCitta(citta) {
  return CONFIG.pagineStatiche ? `citta/${slug(citta)}.html` : `elenco.html?citta=${encodeURIComponent(citta)}`;
}
function urlCategoria(categoria) {
  return CONFIG.pagineStatiche ? `categoria/${slug(categoria)}.html` : `elenco.html?cat=${encodeURIComponent(categoria)}`;
}

/* ---------- Foto ---------- */

// Imposta una foto con "catena di riserva": miniatura (img/thumb/) -> foto originale -> placeholder
function impostaFoto(img, percorso, miniatura) {
  const catena = [];
  if (miniatura && /^img\//.test(percorso || "") && !/^img\/(thumb|placeholder)/.test(percorso)) {
    catena.push(percorso.replace(/^img\//, "img/thumb/"));
  }
  if (percorso) catena.push(percorso);
  catena.push(PLACEHOLDER);
  let i = 0;
  img.addEventListener("error", () => { i += 1; if (i < catena.length) img.src = catena[i]; });
  img.src = catena[0];
}

/* ---------- Dati ---------- */

// Legge data/locali.json e aggiunge la posizione in classifica (calcolata sul voto)
async function caricaLocali() {
  const risposta = await fetch(DATA_URL);
  if (!risposta.ok) throw new Error("HTTP " + risposta.status);
  const dati = await risposta.json();
  const locali = dati.map((l) => ({ ...l, voto: Number(l.voto) }));
  const ordinati = [...locali].sort((a, b) => b.voto - a.voto || a.nome.localeCompare(b.nome, "it"));
  const posizioni = new Map(ordinati.map((l, i) => [l.id, i + 1]));
  return locali.map((l) => ({ ...l, posizione: posizioni.get(l.id) }));
}

// Messaggio nel riquadro #messaggio della pagina
function mostraMessaggio(titolo, testo, azione) {
  const m = document.getElementById("messaggio");
  if (!m) return;
  m.hidden = false;
  const nodi = [crea("strong", "", titolo)];
  if (testo) nodi.push(crea("p", "", testo));
  if (azione) nodi.push(azione);
  m.replaceChildren(...nodi);
}

function mostraErroreDati() {
  mostraMessaggio(
    "Non riesco a caricare i locali.",
    "Se hai aperto il file con un doppio clic, il browser blocca la lettura del JSON. " +
    "Avvia un server locale (vedi LEGGIMI.txt), ad esempio con python3 -m http.server."
  );
}

/* ---------- Condivisione ---------- */

// Usa il menu di condivisione del telefono; altrimenti copia il link
async function condividi(titolo, bottone) {
  const url = location.href.split("#")[0];
  if (navigator.share) {
    try { await navigator.share({ title: titolo, url }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  const originale = bottone.textContent;
  try {
    await navigator.clipboard.writeText(url);
    bottone.textContent = "Link copiato";
    setTimeout(() => { bottone.textContent = originale; }, 2000);
  } catch (e) {
    window.prompt("Copia il link:", url);
  }
}

/* ---------- Elementi comuni: anno, tema, social, statistiche visite ---------- */

(function iniziaComune() {
  const anno = document.getElementById("anno");
  if (anno) anno.textContent = new Date().getFullYear();

  // Tema chiaro/scuro: segue il dispositivo finché la persona non sceglie
  const bottone = document.getElementById("tema");
  if (bottone) {
    const radice = document.documentElement;
    const scuroAttivo = () => radice.dataset.tema === "scuro" ||
      (radice.dataset.tema !== "chiaro" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const etichetta = () => { bottone.textContent = scuroAttivo() ? "Tema chiaro" : "Tema scuro"; };
    bottone.addEventListener("click", () => {
      const nuovo = scuroAttivo() ? "chiaro" : "scuro";
      radice.dataset.tema = nuovo;
      try { localStorage.setItem("tema", nuovo); } catch (e) { /* storage non disponibile */ }
      etichetta();
    });
    etichetta();
  }

  // Link ai social nel footer
  const lista = document.getElementById("social");
  if (lista) {
    const nomi = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };
    Object.keys(nomi).forEach((chiave) => {
      const url = CONFIG.social && CONFIG.social[chiave];
      if (!url) return;
      const li = document.createElement("li");
      const a = crea("a", "", nomi[chiave]);
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      li.appendChild(a);
      lista.appendChild(li);
    });
    if (!lista.children.length) lista.hidden = true;
  }

  // Statistiche di visita senza cookie (GoatCounter), solo se configurate
  if (CONFIG.goatcounter) {
    const s = document.createElement("script");
    s.async = true;
    s.dataset.goatcounter = `https://${CONFIG.goatcounter}.goatcounter.com/count`;
    s.src = "https://gc.zgo.at/count.js";
    document.body.appendChild(s);
  }
})();
