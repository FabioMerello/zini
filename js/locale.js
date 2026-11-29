/* =========================================================
   locale.js – Scheda di un singolo locale (locale.html?id=1)
   Mostra foto, voto, descrizione, video YouTube e Google Maps.
   ========================================================= */

const DATA_URL = "data/locali.json";
const PLACEHOLDER = "img/placeholder.jpg";

document.getElementById("anno").textContent = new Date().getFullYear();

function formattaVoto(voto) {
  return Number(voto).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function crea(tag, classe, testo) {
  const nodo = document.createElement(tag);
  if (classe) nodo.className = classe;
  if (testo !== undefined) nodo.textContent = testo;
  return nodo;
}

// Accetta un ID ("abc123XYZ_-") oppure un link YouTube (watch?v=, youtu.be/, shorts/) e restituisce l'ID
function estraiIdYoutube(valore) {
  if (!valore) return null;
  const v = String(valore).trim();
  if (/^[\w-]{6,20}$/.test(v)) return v;
  const m = v.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{6,20})/);
  return m ? m[1] : null;
}

function conFallback(img) {
  const usa = () => { if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; };
  img.addEventListener("error", usa);
  if (img.complete && img.naturalWidth === 0) usa();
}

function sezione(titolo, contenuto) {
  const s = crea("section", "detail-section");
  s.append(crea("h2", "section-title", titolo), contenuto);
  return s;
}

function iframe(src, titolo, classe) {
  const f = document.createElement("iframe");
  f.src = src;
  f.title = titolo;
  f.loading = "lazy";
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.allowFullscreen = true;
  const box = crea("div", classe);
  box.appendChild(f);
  return box;
}

function disegna(locale, posizione) {
  document.title = `${locale.nome} – Francesco Zini`;
  const scheda = document.getElementById("scheda");

  // Foto con voto e posizione
  const media = crea("div", "detail-media");
  const img = document.createElement("img");
  img.src = locale.foto || PLACEHOLDER;
  img.alt = `Foto di ${locale.nome}`;
  conFallback(img);
  const rank = crea("span", "rank", "#" + posizione);
  rank.title = "Posizione in classifica";
  const badge = crea("span", "score", formattaVoto(locale.voto));
  badge.setAttribute("aria-label", `Voto ${formattaVoto(locale.voto)} su 10`);
  media.append(img, rank, badge);

  // Titolo e dati
  const meta = crea("p", "card-meta");
  meta.append(crea("span", "", locale.citta), crea("span", "tag", locale.categoria), crea("span", "price", locale.prezzo));
  const testa = crea("div", "detail-head");
  testa.append(crea("h2", "detail-title", locale.nome), meta);

  // Testi: descrizione estesa (se c'è) + recensione breve
  const testi = crea("div", "detail-text");
  if (locale.descrizione) testi.appendChild(crea("p", "review", locale.descrizione));
  const citazione = crea("blockquote", "pullquote", locale.recensione);
  testi.appendChild(citazione);

  // Pulsante Google Maps (link personalizzato se presente, altrimenti coordinate)
  const mapsUrl = locale.maps_url ||
    `https://www.google.com/maps/search/?api=1&query=${locale.lat},${locale.lng}`;
  const apri = crea("a", "button", "Apri su Google Maps");
  apri.href = mapsUrl;
  apri.target = "_blank";
  apri.rel = "noopener";
  const azioni = crea("div", "intro-actions");
  azioni.appendChild(apri);

  scheda.append(media, testa, testi, azioni);

  // Video YouTube incorporato (solo se il campo "youtube" è compilato)
  const idVideo = estraiIdYoutube(locale.youtube);
  if (idVideo) {
    scheda.appendChild(sezione("Il video", iframe(
      `https://www.youtube-nocookie.com/embed/${idVideo}`, `Video su ${locale.nome}`, "embed embed-video")));
  }

  // Mappa Google incorporata
  if (typeof locale.lat === "number" && typeof locale.lng === "number") {
    scheda.appendChild(sezione("Dove si trova", iframe(
      `https://www.google.com/maps?q=${locale.lat},${locale.lng}&z=15&output=embed`, `Mappa di ${locale.nome}`, "embed embed-map")));
  }
}

function errore(titolo, testo) {
  const m = document.getElementById("messaggio");
  m.hidden = false;
  m.replaceChildren(crea("strong", "", titolo), crea("p", "", testo));
}

async function avvia() {
  const idRichiesto = new URLSearchParams(location.search).get("id");
  try {
    const risposta = await fetch(DATA_URL);
    if (!risposta.ok) throw new Error("HTTP " + risposta.status);
    const dati = await risposta.json();

    const locale = dati.find((l) => String(l.id) === idRichiesto);
    if (!locale) {
      errore("Locale non trovato.", "Torna alla classifica e scegli un locale dall'elenco.");
      return;
    }
    // Posizione in classifica, calcolata come nella pagina principale
    const perVoto = [...dati].sort((a, b) => b.voto - a.voto || a.nome.localeCompare(b.nome, "it"));
    disegna(locale, perVoto.findIndex((l) => l.id === locale.id) + 1);
  } catch (e) {
    console.error(e);
    errore("Non riesco a caricare il locale.", "Se hai aperto il file con un doppio clic, avvia un server locale (vedi LEGGIMI.txt).");
  }
}

avvia();
