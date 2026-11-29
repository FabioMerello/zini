/* =========================================================
   app.js – Classifica: caricamento dati, ricerca, filtri, ordinamento
   ========================================================= */

const DATA_URL = "data/locali.json";
const PLACEHOLDER = "img/placeholder.jpg";

// Stato corrente dei controlli
const state = { locali: [], ricerca: "", categoria: "tutte", ordine: "voto-desc" };

// Riferimenti agli elementi della pagina
const el = {
  griglia: document.getElementById("griglia"),
  messaggio: document.getElementById("messaggio"),
  conteggio: document.getElementById("conteggio"),
  ricerca: document.getElementById("ricerca"),
  categoria: document.getElementById("categoria"),
  ordinamento: document.getElementById("ordinamento"),
};

document.getElementById("anno").textContent = new Date().getFullYear();

/* ---------- Utilità ---------- */

// Minuscolo e senza accenti: "Forlì" == "forli"
function normalizza(testo) {
  return String(testo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// 9.5 -> "9,5" (formato italiano, sempre un decimale)
function formattaVoto(voto) {
  return Number(voto).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Crea un elemento con classe e testo (textContent evita problemi di sicurezza con testi esterni)
function crea(tag, classe, testo) {
  const nodo = document.createElement(tag);
  if (classe) nodo.className = classe;
  if (testo !== undefined) nodo.textContent = testo;
  return nodo;
}

/* ---------- Caricamento dati ---------- */

async function caricaDati() {
  try {
    const risposta = await fetch(DATA_URL);
    if (!risposta.ok) throw new Error("HTTP " + risposta.status);
    const dati = await risposta.json();

    // Posizione in classifica: calcolata sul voto, indipendente da filtri e ordinamento
    const perVoto = [...dati].sort((a, b) => b.voto - a.voto || a.nome.localeCompare(b.nome, "it"));
    const posizioni = new Map(perVoto.map((l, i) => [l.id, i + 1]));
    state.locali = dati.map((l) => ({ ...l, posizione: posizioni.get(l.id) }));

    riempiCategorie();
    aggiorna();
  } catch (errore) {
    console.error(errore);
    mostraErrore();
  }
}

function mostraErrore() {
  el.conteggio.textContent = "";
  el.messaggio.hidden = false;
  el.messaggio.replaceChildren(
    crea("strong", "", "Non riesco a caricare i locali."),
    crea("p", "", "Se hai aperto il file con un doppio clic, il browser blocca la lettura del JSON. " +
      "Avvia un piccolo server locale (vedi LEGGIMI.txt), ad esempio con il comando python3 -m http.server dalla cartella del sito.")
  );
}

/* ---------- Filtri ---------- */

function riempiCategorie() {
  const categorie = [...new Set(state.locali.map((l) => l.categoria))].sort((a, b) => a.localeCompare(b, "it"));
  categorie.forEach((c) => {
    const opzione = crea("option", "", c);
    opzione.value = c;
    el.categoria.appendChild(opzione);
  });
}

function filtraEOrdina() {
  const q = normalizza(state.ricerca.trim());

  let risultati = state.locali.filter((l) => {
    const corrisponde = !q || normalizza(`${l.nome} ${l.citta} ${l.categoria}`).includes(q);
    const categoriaOk = state.categoria === "tutte" || l.categoria === state.categoria;
    return corrisponde && categoriaOk;
  });

  const cmp = (a, b) => a.localeCompare(b, "it");
  const ordinamenti = {
    "voto-desc": (a, b) => b.voto - a.voto || cmp(a.nome, b.nome),
    "voto-asc": (a, b) => a.voto - b.voto || cmp(a.nome, b.nome),
    "nome-asc": (a, b) => cmp(a.nome, b.nome),
    "nome-desc": (a, b) => cmp(b.nome, a.nome),
    "citta-asc": (a, b) => cmp(a.citta, b.citta) || cmp(a.nome, b.nome),
  };
  return risultati.sort(ordinamenti[state.ordine]);
}

/* ---------- Disegno della griglia ---------- */

function creaCard(locale) {
  const card = crea("article", "card");

  // Foto con badge e posizione
  const media = crea("div", "card-media");
  const img = document.createElement("img");
  img.src = locale.foto || PLACEHOLDER;
  img.alt = `Foto di ${locale.nome}`;
  img.loading = "lazy";
  // Se la foto non esiste, usa il placeholder (una sola volta, per evitare loop)
  img.addEventListener("error", () => {
    if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER;
  });
  const rank = crea("span", "rank", "#" + locale.posizione);
  rank.title = "Posizione in classifica";
  const badge = crea("span", "score", formattaVoto(locale.voto));
  badge.setAttribute("aria-label", `Voto ${formattaVoto(locale.voto)} su 10`);
  media.append(img, rank, badge);

  // Testi
  const corpo = crea("div", "card-body");
  const meta = crea("p", "card-meta");
  meta.append(crea("span", "", locale.citta), crea("span", "tag", locale.categoria), crea("span", "price", locale.prezzo));
  // Il titolo è un link alla scheda del locale (l'intera card è cliccabile, vedi CSS)
  const titolo = crea("h2", "card-title");
  const link = crea("a", "", locale.nome);
  link.href = "locale.html?id=" + encodeURIComponent(locale.id);
  titolo.appendChild(link);
  corpo.append(titolo, meta, crea("p", "review", locale.recensione));

  card.append(media, corpo);
  return card;
}

function aggiorna() {
  const risultati = filtraEOrdina();
  el.griglia.replaceChildren(...risultati.map(creaCard));

  el.conteggio.textContent = risultati.length === 1 ? "1 locale" : `${risultati.length} locali`;

  // Nessun risultato: messaggio con azione per ripartire
  if (risultati.length === 0) {
    const reset = crea("button", "", "Azzera ricerca e filtri");
    reset.type = "button";
    reset.addEventListener("click", azzera);
    el.messaggio.hidden = false;
    el.messaggio.replaceChildren(crea("p", "", "Nessun locale trovato. Prova con un altro nome, città o categoria."), reset);
  } else {
    el.messaggio.hidden = true;
  }
}

function azzera() {
  state.ricerca = "";
  state.categoria = "tutte";
  el.ricerca.value = "";
  el.categoria.value = "tutte";
  aggiorna();
}

/* ---------- Eventi ---------- */

el.ricerca.addEventListener("input", (e) => { state.ricerca = e.target.value; aggiorna(); });
el.categoria.addEventListener("change", (e) => { state.categoria = e.target.value; aggiorna(); });
el.ordinamento.addEventListener("change", (e) => { state.ordine = e.target.value; aggiorna(); });

/* ---------- Foto di Francesco e ultimi video ---------- */

const VIDEO_URL = "data/video.json";

// Se la foto di Francesco manca, mostra il placeholder
const fotoFrancesco = document.getElementById("foto-francesco");
function usaPlaceholder() { if (!fotoFrancesco.src.endsWith(PLACEHOLDER)) fotoFrancesco.src = PLACEHOLDER; }
fotoFrancesco.addEventListener("error", usaPlaceholder);
if (fotoFrancesco.complete && fotoFrancesco.naturalWidth === 0) usaPlaceholder();

// Accetta un ID YouTube oppure un link intero e restituisce l'ID
function estraiIdYoutube(valore) {
  if (!valore) return null;
  const v = String(valore).trim();
  if (/^[\w-]{6,20}$/.test(v)) return v;
  const m = v.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{6,20})/);
  return m ? m[1] : null;
}

function creaVideo(video) {
  const id = estraiIdYoutube(video.id || video.url);
  if (!id) return null;

  const a = crea("a", "video-card");
  a.href = "https://www.youtube.com/watch?v=" + id;
  a.target = "_blank";
  a.rel = "noopener";

  const miniatura = crea("div", "video-thumb");
  const img = document.createElement("img");
  img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; // miniatura ufficiale di YouTube
  img.alt = "";
  img.loading = "lazy";
  img.addEventListener("error", () => { if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; });
  miniatura.append(img, crea("span", "play"));

  const testo = crea("div", "video-info");
  testo.appendChild(crea("h3", "video-title", video.titolo || "Guarda il video"));
  if (video.data) {
    const quando = new Date(video.data);
    if (!isNaN(quando)) {
      testo.appendChild(crea("p", "video-date", quando.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })));
    }
  }
  a.append(miniatura, testo);
  return a;
}

async function caricaVideo() {
  const sezione = document.getElementById("video");
  try {
    const risposta = await fetch(VIDEO_URL);
    if (!risposta.ok) throw new Error("HTTP " + risposta.status);
    const dati = await risposta.json();
    const schede = (dati.video || []).slice(0, 4).map(creaVideo).filter(Boolean);
    if (schede.length === 0) return; // niente video: la sezione resta nascosta
    document.getElementById("griglia-video").replaceChildren(...schede);
    if (dati.canale) document.getElementById("link-canale").href = dati.canale;
    sezione.hidden = false;
  } catch (errore) {
    console.error(errore); // senza video.json il sito funziona comunque
  }
}

caricaVideo();
caricaDati();
