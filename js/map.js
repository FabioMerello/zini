/* =========================================================
   map.js – Mappa interattiva con Leaflet.js + OpenStreetMap
   Legge gli stessi dati di data/locali.json usati dalla classifica.
   ========================================================= */

const DATA_URL = "data/locali.json";
const PLACEHOLDER = "img/placeholder.jpg";

function formattaVoto(voto) {
  return Number(voto).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function crea(tag, classe, testo) {
  const nodo = document.createElement(tag);
  if (classe) nodo.className = classe;
  if (testo !== undefined) nodo.textContent = testo;
  return nodo;
}

// Contenuto del popup: foto, nome, voto e città
function creaPopup(locale) {
  const box = crea("div", "popup");

  const img = document.createElement("img");
  img.className = "popup-img";
  img.src = locale.foto || PLACEHOLDER;
  img.alt = `Foto di ${locale.nome}`;
  img.addEventListener("error", () => {
    if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER;
  });

  const corpo = crea("div", "popup-body");
  const meta = crea("p", "popup-meta");
  meta.append(crea("span", "", locale.citta), crea("span", "popup-score", formattaVoto(locale.voto)));
  const scheda = crea("a", "popup-link", "Apri la scheda");
  scheda.href = "locale.html?id=" + encodeURIComponent(locale.id);
  corpo.append(crea("h2", "popup-title", locale.nome), meta, scheda);

  box.append(img, corpo);
  return box;
}

async function avviaMappa() {
  // Mappa centrata sull'Italia (verrà ricentrata sui marker appena caricati)
  const mappa = L.map("mappa", { scrollWheelZoom: true }).setView([42.5, 12.5], 6);

  // Tile di OpenStreetMap (l'attribuzione è obbligatoria per licenza)
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(mappa);

  try {
    const risposta = await fetch(DATA_URL);
    if (!risposta.ok) throw new Error("HTTP " + risposta.status);
    const locali = await risposta.json();

    const punti = [];
    locali.forEach((locale) => {
      // Salta eventuali locali senza coordinate valide
      if (typeof locale.lat !== "number" || typeof locale.lng !== "number") return;

      // Marker personalizzato: un cerchio con il voto dentro
      const icona = L.divIcon({
        className: "", // evita lo stile di default di Leaflet
        html: `<div class="marker-voto">${formattaVoto(locale.voto)}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -22],
      });

      L.marker([locale.lat, locale.lng], { icon: icona, title: locale.nome, alt: locale.nome })
        .addTo(mappa)
        .bindPopup(creaPopup(locale), { maxWidth: 260, closeButton: true });

      punti.push([locale.lat, locale.lng]);
    });

    // Inquadra tutti i marker
    if (punti.length > 1) mappa.fitBounds(punti, { padding: [50, 50] });
    else if (punti.length === 1) mappa.setView(punti[0], 13);
  } catch (errore) {
    console.error(errore);
    const msg = document.getElementById("messaggio");
    msg.hidden = false;
    msg.replaceChildren(
      crea("strong", "", "Non riesco a caricare i locali."),
      crea("p", "", "Se hai aperto il file con un doppio clic, avvia un server locale (vedi LEGGIMI.txt), ad esempio con python3 -m http.server.")
    );
  }
}

avviaMappa();
