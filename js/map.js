/* =========================================================
   map.js – Mappa interattiva (Leaflet + OpenStreetMap)
   Marker raggruppati (markercluster), popup, "Vicino a me",
   apertura diretta di un locale con mappa.html?id=...
   ========================================================= */

function creaPopup(l) {
  const box = crea("div", "popup");
  const img = document.createElement("img");
  img.className = "popup-img";
  img.alt = `Foto di ${l.nome}`;
  impostaFoto(img, l.foto, true);

  const corpo = crea("div", "popup-body");
  const meta = crea("p", "popup-meta");
  meta.append(crea("span", "", l.citta), crea("span", "popup-score", formattaVoto(l.voto)));
  const scheda = crea("a", "popup-link", "Apri la scheda");
  scheda.href = urlLocale(l);
  corpo.append(crea("h2", "popup-title", l.nome), meta, scheda);

  box.append(img, corpo);
  return box;
}

function haCoordinate(l) {
  return typeof l.lat === "number" && typeof l.lng === "number";
}

// Pulsante "Vicino a me": trova la posizione e mostra il locale più vicino
function aggiungiPosizione(mappa, locali, gruppo, marker) {
  const Controllo = L.Control.extend({
    onAdd() {
      const b = L.DomUtil.create("button", "locate-btn");
      b.type = "button";
      b.textContent = "Vicino a me";
      L.DomEvent.disableClickPropagation(b);
      b.addEventListener("click", () => mappa.locate({ maxZoom: 13 }));
      return b;
    },
  });
  new Controllo({ position: "topright" }).addTo(mappa);

  let io = null;
  mappa.on("locationfound", (e) => {
    if (io) io.remove();
    io = L.circleMarker(e.latlng, { radius: 8, color: "#fff", weight: 3, fillColor: "#1f5c45", fillOpacity: 1 })
      .addTo(mappa).bindTooltip("Sei qui");

    let vicino = null;
    let minima = Infinity;
    locali.filter(haCoordinate).forEach((l) => {
      const d = e.latlng.distanceTo([l.lat, l.lng]);
      if (d < minima) { minima = d; vicino = l; }
    });
    if (vicino) {
      mappa.fitBounds([e.latlng, [vicino.lat, vicino.lng]], { padding: [70, 70], maxZoom: 15 });
      const m = marker.get(String(vicino.id));
      gruppo.zoomToShowLayer(m, () => m.openPopup());
    }
  });
  mappa.on("locationerror", () => {
    mostraMessaggio("Non riesco a trovare la tua posizione.", "Controlla che il browser abbia il permesso di usare la posizione.");
  });
}

async function avviaMappa() {
  const mappa = L.map("mappa", { scrollWheelZoom: true }).setView([42.5, 12.5], 6);

  // Tile di OpenStreetMap (l'attribuzione è obbligatoria per licenza)
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(mappa);

  try {
    const locali = await caricaLocali();

    // Marker vicini tra loro si raggruppano in un cerchio con il numero di locali
    const gruppo = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 45,
      iconCreateFunction: (c) => L.divIcon({
        html: `<div class="cluster">${c.getChildCount()}</div>`,
        className: "",
        iconSize: [44, 44],
      }),
    });

    const marker = new Map();
    const punti = [];
    locali.filter(haCoordinate).forEach((l) => {
      const icona = L.divIcon({
        className: "",
        html: `<div class="marker-voto">${formattaVoto(l.voto)}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -22],
      });
      const m = L.marker([l.lat, l.lng], { icon: icona, title: l.nome, alt: l.nome });
      m.bindPopup(creaPopup(l), { maxWidth: 260 });
      gruppo.addLayer(m);
      marker.set(String(l.id), m);
      punti.push([l.lat, l.lng]);
    });
    mappa.addLayer(gruppo);

    if (punti.length > 1) mappa.fitBounds(punti, { padding: [50, 50] });
    else if (punti.length === 1) mappa.setView(punti[0], 13);

    // Apertura diretta: mappa.html?id=3
    const richiesto = new URLSearchParams(location.search).get("id");
    if (richiesto && marker.has(richiesto)) {
      const m = marker.get(richiesto);
      gruppo.zoomToShowLayer(m, () => m.openPopup());
    }

    aggiungiPosizione(mappa, locali, gruppo, marker);
  } catch (e) {
    console.error(e);
    mostraErroreDati();
  }
}

avviaMappa();
