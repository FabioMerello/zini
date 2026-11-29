/* =========================================================
   app.js – Classifica (index.html) ed elenchi per città/categoria (elenco.html)
   Ricerca, filtri, ordinamento, filtri rapidi, "Mostra altri", filtri nell'indirizzo.
   ========================================================= */

const $ = (id) => document.getElementById(id);

// Valori di partenza dei filtri. Le pagine città/categoria li preimpostano (PAGINA.preset)
const BASE = { q: "", cat: "tutte", citta: "tutte", prezzo: "tutti", min: 0, ord: "voto-desc", rapida: "", ...(PAGINA.preset || {}) };
const stato = { ...BASE, pagina: 1 };
let tutti = [];

const annoCorrente = new Date().getFullYear();

/* ---------- Filtri nell'indirizzo (?citta=Napoli&min=9) ---------- */

function leggiUrl() {
  const p = new URLSearchParams(location.search);
  if (p.has("q")) stato.q = p.get("q");
  if (p.has("cat")) stato.cat = p.get("cat");
  if (p.has("citta")) stato.citta = p.get("citta");
  if (p.has("prezzo")) stato.prezzo = p.get("prezzo");
  if (p.has("min")) stato.min = Number(p.get("min")) || 0;
  if (p.has("ord")) stato.ord = p.get("ord");
  if (p.has("r")) stato.rapida = p.get("r");
}

function scriviUrl() {
  const p = new URLSearchParams();
  const campi = { q: stato.q, cat: stato.cat, citta: stato.citta, prezzo: stato.prezzo, min: stato.min, ord: stato.ord, r: stato.rapida };
  const base = { q: BASE.q, cat: BASE.cat, citta: BASE.citta, prezzo: BASE.prezzo, min: BASE.min, ord: BASE.ord, r: BASE.rapida };
  Object.keys(campi).forEach((k) => { if (String(campi[k]) !== String(base[k])) p.set(k, campi[k]); });
  const query = p.toString();
  try { history.replaceState(null, "", location.pathname + (query ? "?" + query : "")); } catch (e) { /* ignora */ }
}

/* ---------- Filtri e ordinamento ---------- */

function economico(l) {
  return typeof l.prezzo_medio === "number" ? l.prezzo_medio <= CONFIG.sogliaEconomico : l.prezzo === "€";
}

function filtraEOrdina() {
  // Ricerca a più parole: "pizzeria napoli" trova i locali che contengono entrambe
  const parole = normalizza(stato.q).split(/\s+/).filter(Boolean);
  let r = tutti.filter((l) => {
    const testo = normalizza(`${l.nome} ${l.citta} ${l.categoria}`);
    if (!parole.every((p) => testo.includes(p))) return false;
    if (stato.cat !== "tutte" && l.categoria !== stato.cat) return false;
    if (stato.citta !== "tutte" && l.citta !== stato.citta) return false;
    if (stato.prezzo !== "tutti" && l.prezzo !== stato.prezzo) return false;
    if (l.voto < stato.min) return false;
    if (stato.rapida === "anno" && !String(l.data_visita || "").startsWith(String(annoCorrente))) return false;
    if (stato.rapida === "economici" && !economico(l)) return false;
    return true;
  });

  const cmp = (a, b) => a.localeCompare(b, "it");
  const ordinamenti = {
    "voto-desc": (a, b) => b.voto - a.voto || cmp(a.nome, b.nome),
    "voto-asc": (a, b) => a.voto - b.voto || cmp(a.nome, b.nome),
    "nome-asc": (a, b) => cmp(a.nome, b.nome),
    "nome-desc": (a, b) => cmp(b.nome, a.nome),
    "citta-asc": (a, b) => cmp(a.citta, b.citta) || cmp(a.nome, b.nome),
  };
  if (stato.rapida === "top10") {
    r.sort(ordinamenti["voto-desc"]);
    return r.slice(0, 10);
  }
  return r.sort(ordinamenti[stato.ord] || ordinamenti["voto-desc"]);
}

/* ---------- Disegno ---------- */

function creaCard(l) {
  const card = crea("article", "card");

  const media = crea("div", "card-media");
  const img = document.createElement("img");
  img.alt = `Foto di ${l.nome}`;
  img.loading = "lazy";
  impostaFoto(img, l.foto, true); // usa la miniatura se esiste
  const rank = crea("span", "rank", "#" + l.posizione);
  rank.title = "Posizione in classifica";
  const badge = crea("span", "score", formattaVoto(l.voto));
  badge.setAttribute("aria-label", `Voto ${formattaVoto(l.voto)} su 10`);
  media.append(img, rank, badge);

  const corpo = crea("div", "card-body");
  const meta = crea("p", "card-meta");
  meta.append(crea("span", "", l.citta), crea("span", "tag", l.categoria), crea("span", "price", l.prezzo));
  const titolo = crea("h2", "card-title");
  const link = crea("a", "", l.nome);
  link.href = urlLocale(l); // l'intera card è cliccabile (vedi CSS)
  titolo.appendChild(link);
  corpo.append(titolo, meta, crea("p", "review", l.recensione));

  card.append(media, corpo);
  return card;
}

function aggiorna() {
  const risultati = filtraEOrdina();
  const mostrati = risultati.slice(0, stato.pagina * CONFIG.perPagina);
  $("griglia").replaceChildren(...mostrati.map(creaCard));

  $("conteggio").textContent = risultati.length === mostrati.length
    ? (risultati.length === 1 ? "1 locale" : `${risultati.length} locali`)
    : `${mostrati.length} di ${risultati.length} locali`;

  // "Mostra altri"
  const altri = $("altri");
  const restanti = risultati.length - mostrati.length;
  altri.hidden = restanti <= 0;
  if (restanti > 0) altri.textContent = `Mostra altri (${restanti})`;

  // Nessun risultato
  if (risultati.length === 0) {
    const reset = crea("button", "", "Azzera filtri");
    reset.type = "button";
    reset.addEventListener("click", azzera);
    mostraMessaggio("Nessun locale trovato.", "Prova con un altro nome, città o categoria.", reset);
  } else {
    $("messaggio").hidden = true;
  }

  // Filtri rapidi evidenziati
  document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.rapida === stato.rapida)));

  // Titolo dell'elenco (solo nella versione dinamica di elenco.html)
  const titolo = $("titolo-elenco");
  if (titolo && !PAGINA.titolo) {
    titolo.textContent = stato.citta !== "tutte" ? `Locali a ${stato.citta}`
      : stato.cat !== "tutte" ? `${stato.cat}: la classifica` : "La classifica";
  }
  scriviUrl();
}

function azzera() {
  Object.assign(stato, BASE, { pagina: 1 });
  sincronizzaControlli();
  aggiorna();
}

/* ---------- Controlli ---------- */

function riempi(select, valori) {
  valori.forEach((v) => {
    const o = crea("option", "", v);
    o.value = v;
    select.appendChild(o);
  });
}

function sincronizzaControlli() {
  $("ricerca").value = stato.q;
  $("categoria").value = stato.cat;
  $("citta").value = stato.citta;
  $("prezzo").value = stato.prezzo;
  $("minimo").value = String(stato.min);
  $("ordinamento").value = stato.ord;
}

function preparaControlli() {
  const unici = (campo) => [...new Set(tutti.map((l) => l[campo]).filter(Boolean))];
  riempi($("categoria"), unici("categoria").sort((a, b) => a.localeCompare(b, "it")));
  riempi($("citta"), unici("citta").sort((a, b) => a.localeCompare(b, "it")));
  riempi($("prezzo"), unici("prezzo").sort((a, b) => a.length - b.length));

  // Etichette dei filtri rapidi
  document.querySelector('[data-rapida="anno"]').textContent = `Visitati nel ${annoCorrente}`;
  document.querySelector('[data-rapida="economici"]').textContent = `Sotto i ${CONFIG.sogliaEconomico} €`;

  // Campo bloccato nelle pagine città/categoria
  if (PAGINA.lock === "citta") $("campo-citta").hidden = true;
  if (PAGINA.lock === "cat") $("campo-categoria").hidden = true;

  leggiUrl();
  sincronizzaControlli();

  const cambia = (campo, converti = (v) => v) => (e) => { stato[campo] = converti(e.target.value); stato.pagina = 1; aggiorna(); };
  $("ricerca").addEventListener("input", cambia("q"));
  $("categoria").addEventListener("change", cambia("cat"));
  $("citta").addEventListener("change", cambia("citta"));
  $("prezzo").addEventListener("change", cambia("prezzo"));
  $("minimo").addEventListener("change", cambia("min", Number));
  $("ordinamento").addEventListener("change", cambia("ord"));

  document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => {
    stato.rapida = stato.rapida === c.dataset.rapida ? "" : c.dataset.rapida; // clic ripetuto = disattiva
    stato.pagina = 1;
    aggiorna();
  }));

  $("azzera").addEventListener("click", azzera);
  $("altri").addEventListener("click", () => { stato.pagina += 1; aggiorna(); });
  $("condividi").addEventListener("click", (e) => condividi(document.title, e.currentTarget));
}

/* ---------- Statistiche in home ---------- */

function mostraStatistiche() {
  const box = $("statistiche");
  if (!box || tutti.length === 0) return;
  const citta = new Set(tutti.map((l) => l.citta)).size;
  const media = tutti.reduce((s, l) => s + l.voto, 0) / tutti.length;
  box.textContent = `${tutti.length} locali visitati in ${citta} ${citta === 1 ? "città" : "città"}, con un voto medio di ${formattaVoto(media)}.`;
}

/* ---------- Foto di Francesco e ultimi video (solo index.html) ---------- */

function preparaFotoFrancesco() {
  const foto = $("foto-francesco");
  if (foto) impostaFoto(foto, "img/francesco.jpg", false);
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
  img.alt = "";
  img.loading = "lazy";
  // Miniatura ufficiale di YouTube; se non esiste, usa il placeholder
  img.addEventListener("error", () => { if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; });
  img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  miniatura.append(img, crea("span", "play"));

  const testo = crea("div", "video-info");
  testo.appendChild(crea("h3", "video-title", video.titolo || "Guarda il video"));
  if (video.data && formattaData(video.data)) testo.appendChild(crea("p", "video-date", formattaData(video.data)));
  a.append(miniatura, testo);
  return a;
}

async function caricaVideo() {
  const sezione = $("video");
  if (!sezione) return;
  try {
    const risposta = await fetch("data/video.json");
    if (!risposta.ok) throw new Error("HTTP " + risposta.status);
    const dati = await risposta.json();
    const schede = (dati.video || []).slice(0, 4).map(creaVideo).filter(Boolean);
    if (schede.length === 0) return; // niente video: la sezione resta nascosta
    $("griglia-video").replaceChildren(...schede);
    if (dati.canale) $("link-canale").href = dati.canale;
    sezione.hidden = false;
  } catch (e) {
    console.error(e); // senza video.json il sito funziona comunque
  }
}

/* ---------- Avvio ---------- */

async function avvia() {
  preparaFotoFrancesco();
  caricaVideo();
  try {
    tutti = await caricaLocali();
    mostraStatistiche();
    preparaControlli();
    aggiorna();
  } catch (e) {
    console.error(e);
    mostraErroreDati();
  }
}

avvia();
