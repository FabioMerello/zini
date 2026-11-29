/* =========================================================
   locale.js – Scheda di un locale
   Funziona sia come locale.html?id=3 sia come pagina generata locale/<nome>.html
   ========================================================= */

const ETICHETTE_VOTI = { cibo: "Cibo", servizio: "Servizio", ambiente: "Ambiente", qualita_prezzo: "Qualità/prezzo" };

function sezione(titolo, ...contenuto) {
  const s = crea("section", "detail-section");
  s.append(crea("h2", "section-title", titolo), ...contenuto);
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

function linkEsterno(testo, url, classe) {
  const a = crea("a", classe || "", testo);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

/* ---------- Blocchi della scheda ---------- */

function bloccoVoti(voti) {
  const righe = Object.keys(ETICHETTE_VOTI).filter((k) => typeof voti[k] === "number");
  if (!righe.length) return null;
  const box = crea("div", "voti");
  righe.forEach((k) => {
    const riga = crea("div", "voto-riga");
    const barra = crea("div", "bar");
    const riempita = crea("span", "bar-fill");
    riempita.style.width = Math.max(0, Math.min(100, voti[k] * 10)) + "%";
    barra.appendChild(riempita);
    riga.append(crea("span", "voto-nome", ETICHETTE_VOTI[k]), barra, crea("span", "voto-valore", formattaVoto(voti[k])));
    box.appendChild(riga);
  });
  return sezione("Il voto in dettaglio", box);
}

function elenco(titolo, voci, classe) {
  const box = crea("div", "piatti-col " + classe);
  box.appendChild(crea("h3", "piatti-titolo", titolo));
  const ul = crea("ul", "piatti-lista");
  voci.forEach((v) => ul.appendChild(crea("li", "", v)));
  box.appendChild(ul);
  return box;
}

function bloccoPiatti(piatti) {
  const si = (piatti.consigliati || []).filter(Boolean);
  const no = (piatti.da_evitare || []).filter(Boolean);
  if (!si.length && !no.length) return null;
  const box = crea("div", "piatti");
  if (si.length) box.appendChild(elenco("Da ordinare", si, "piatti-si"));
  if (no.length) box.appendChild(elenco("Meglio evitare", no, "piatti-no"));
  return sezione("Cosa ordinare", box);
}

function bloccoContatti(c) {
  const dl = crea("dl", "contatti");
  const riga = (nome, nodo) => { dl.append(crea("dt", "", nome), (() => { const dd = crea("dd"); dd.appendChild(nodo); return dd; })()); };
  if (c.orari) riga("Orari", document.createTextNode(c.orari));
  if (c.telefono) {
    const a = crea("a", "", c.telefono);
    a.href = "tel:" + String(c.telefono).replace(/[^\d+]/g, "");
    riga("Telefono", a);
  }
  if (c.sito) riga("Sito", linkEsterno(String(c.sito).replace(/^https?:\/\//, "").replace(/\/$/, ""), /^https?:/.test(c.sito) ? c.sito : "https://" + c.sito));
  if (c.instagram) {
    const handle = String(c.instagram).replace(/^@/, "");
    const url = /^https?:/.test(c.instagram) ? c.instagram : `https://www.instagram.com/${handle}/`;
    riga("Instagram", linkEsterno(/^https?:/.test(c.instagram) ? "Profilo" : "@" + handle, url));
  }
  return dl.children.length ? sezione("Informazioni", dl) : null;
}

/* ---------- Galleria con ingrandimento ---------- */

function bloccoGalleria(foto, nome) {
  const lista = foto.filter(Boolean);
  if (!lista.length) return null;
  const griglia = crea("div", "galleria");
  lista.forEach((percorso, i) => {
    const b = crea("button", "galleria-item");
    b.type = "button";
    b.setAttribute("aria-label", `Ingrandisci la foto ${i + 1} di ${nome}`);
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    impostaFoto(img, percorso, true);
    b.appendChild(img);
    b.addEventListener("click", () => apriFoto(lista, i, nome));
    griglia.appendChild(b);
  });
  return sezione("Foto", griglia);
}

function apriFoto(lista, indice, nome) {
  let dlg = document.getElementById("lightbox");
  if (!dlg) {
    dlg = crea("dialog", "lightbox");
    dlg.id = "lightbox";
    dlg.innerHTML = '<button type="button" class="lb-chiudi" aria-label="Chiudi">×</button>' +
      '<button type="button" class="lb-prev" aria-label="Foto precedente">‹</button>' +
      '<img alt=""><button type="button" class="lb-next" aria-label="Foto successiva">›</button>';
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // clic sullo sfondo
    dlg.querySelector(".lb-chiudi").addEventListener("click", () => dlg.close());
  }
  let corrente = indice;
  const img = dlg.querySelector("img");
  const mostra = () => {
    img.alt = `Foto ${corrente + 1} di ${lista.length} – ${nome}`;
    img.onerror = () => { if (!img.src.endsWith(PLACEHOLDER)) img.src = PLACEHOLDER; };
    img.src = lista[corrente];
  };
  const vai = (d) => { corrente = (corrente + d + lista.length) % lista.length; mostra(); };
  dlg.querySelector(".lb-prev").onclick = () => vai(-1);
  dlg.querySelector(".lb-next").onclick = () => vai(1);
  dlg.onkeydown = (e) => { if (e.key === "ArrowLeft") vai(-1); if (e.key === "ArrowRight") vai(1); };
  dlg.classList.toggle("singola", lista.length < 2);
  mostra();
  if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
}

/* ---------- Pagina ---------- */

function disegna(l, tutti) {
  document.title = `${l.nome} – Francesco Zini`;
  const scheda = document.getElementById("scheda");
  const contatti = l.contatti || {};

  // Foto principale con voto e posizione
  const media = crea("div", "detail-media");
  const img = document.createElement("img");
  img.alt = `Foto di ${l.nome}`;
  impostaFoto(img, l.foto, false);
  const rank = crea("span", "rank", "#" + l.posizione);
  rank.title = "Posizione in classifica";
  const badge = crea("span", "score", formattaVoto(l.voto));
  badge.setAttribute("aria-label", `Voto ${formattaVoto(l.voto)} su 10`);
  media.append(img, rank, badge);

  // Titolo e dati (città e categoria portano alle pagine dedicate)
  const meta = crea("p", "card-meta");
  const citta = crea("a", "tag-link", l.citta); citta.href = urlCitta(l.citta);
  const categoria = crea("a", "tag tag-link", l.categoria); categoria.href = urlCategoria(l.categoria);
  meta.append(citta, categoria, crea("span", "price", l.prezzo));
  if (typeof l.prezzo_medio === "number") meta.appendChild(crea("span", "", `circa ${l.prezzo_medio} € a persona`));
  if (l.data_visita && formattaData(l.data_visita)) meta.appendChild(crea("span", "", `Visitato il ${formattaData(l.data_visita)}`));
  const testa = crea("div", "detail-head");
  testa.append(crea("h2", "detail-title", l.nome), meta);

  // Testi
  const testi = crea("div", "detail-text");
  if (l.descrizione) testi.appendChild(crea("p", "review", l.descrizione));
  testi.appendChild(crea("blockquote", "pullquote", l.recensione));

  // Azioni
  const azioni = crea("div", "intro-actions");
  const mapsUrl = l.maps_url || `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
  azioni.appendChild(linkEsterno("Apri su Google Maps", mapsUrl, "button"));
  if (contatti.prenota_url) azioni.appendChild(linkEsterno("Prenota", contatti.prenota_url, "button button-ghost"));
  const sulMappa = crea("a", "button button-ghost", "Vedi sulla mappa");
  sulMappa.href = "mappa.html?id=" + encodeURIComponent(l.id);
  azioni.appendChild(sulMappa);
  const share = crea("button", "button button-ghost", "Condividi");
  share.type = "button";
  share.addEventListener("click", () => condividi(`${l.nome} – Francesco Zini`, share));
  azioni.appendChild(share);

  scheda.append(media, testa, testi, azioni);

  // Blocchi opzionali: compaiono solo se i dati ci sono
  const blocchi = [
    l.voti ? bloccoVoti(l.voti) : null,
    l.piatti ? bloccoPiatti(l.piatti) : null,
    bloccoContatti(contatti),
    l.galleria ? bloccoGalleria(l.galleria, l.nome) : null,
  ];
  const idVideo = estraiIdYoutube(l.youtube);
  if (idVideo) {
    blocchi.push(sezione("Il video", iframe(`https://www.youtube-nocookie.com/embed/${idVideo}`, `Video su ${l.nome}`, "embed embed-video")));
  }
  if (typeof l.lat === "number" && typeof l.lng === "number") {
    blocchi.push(sezione("Dove si trova", iframe(`https://www.google.com/maps?q=${l.lat},${l.lng}&z=15&output=embed`, `Mappa di ${l.nome}`, "embed embed-map")));
  }

  // Altri locali nella stessa città
  const vicini = tutti.filter((x) => x.citta === l.citta && x.id !== l.id).sort((a, b) => b.voto - a.voto).slice(0, 3);
  if (vicini.length) {
    const ul = crea("ul", "correlati");
    vicini.forEach((x) => {
      const li = document.createElement("li");
      const a = crea("a", "", x.nome); a.href = urlLocale(x);
      li.append(a, crea("span", "popup-score", formattaVoto(x.voto)));
      ul.appendChild(li);
    });
    const tutti_ = crea("a", "text-link", `Tutti i locali a ${l.citta}`); tutti_.href = urlCitta(l.citta);
    blocchi.push(sezione(`Altri locali a ${l.citta}`, ul, tutti_));
  }

  blocchi.filter(Boolean).forEach((b) => scheda.appendChild(b));
}

async function avvia() {
  const idRichiesto = PAGINA.id !== undefined ? PAGINA.id : new URLSearchParams(location.search).get("id");
  try {
    const tutti = await caricaLocali();
    const locale = tutti.find((l) => String(l.id) === String(idRichiesto));
    if (!locale) {
      mostraMessaggio("Locale non trovato.", "Torna alla classifica e scegli un locale dall'elenco.");
      return;
    }
    disegna(locale, tutti);
  } catch (e) {
    console.error(e);
    mostraErroreDati();
  }
}

avvia();
