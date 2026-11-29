#!/usr/bin/env python3
"""
genera.py – Prepara il sito dopo ogni modifica ai dati.

Cosa fa:
  1. (opzionale) scarica il foglio Google Sheets pubblicato come CSV e aggiorna data/locali.json
  2. assegna a ogni locale un indirizzo pulito ("slug")
  3. genera le pagine per le anteprime di condivisione e per Google:
       locale/<nome>.html   citta/<citta>.html   categoria/<categoria>.html
  4. genera sitemap.xml, robots.txt e, se configurato, il file CNAME del dominio

Uso:   python3 tools/genera.py        (dalla cartella principale del sito)
Impostazioni: tools/impostazioni.json
Richiede solo Python 3.8+ (nessuna libreria da installare).
"""
import csv
import html
import io
import json
import re
import shutil
import sys
import unicodedata
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMPOSTAZIONI = ROOT / "tools" / "impostazioni.json"
DATI = ROOT / "data" / "locali.json"


def slug(testo):
    """Testo -> indirizzo pulito. DEVE restare uguale a slug() di js/common.js."""
    t = unicodedata.normalize("NFD", str(testo))
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def carica_impostazioni():
    try:
        return json.loads(IMPOSTAZIONI.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}


# ---------------------------------------------------------------- Google Sheets

def numero(valore):
    v = str(valore or "").strip().replace(",", ".")
    try:
        return float(v) if v else None
    except ValueError:
        return None


def elenco(valore):
    return [x.strip() for x in str(valore or "").split("|") if x.strip()]


def riga_a_locale(r, n):
    g = lambda k: (r.get(k) or "").strip()
    l = {
        "id": int(g("id")) if g("id").isdigit() else n,
        "nome": g("nome"), "citta": g("citta"), "categoria": g("categoria"),
        "voto": numero(g("voto")), "prezzo": g("prezzo"),
        "recensione": g("recensione"), "foto": g("foto"),
        "lat": numero(g("lat")), "lng": numero(g("lng")),
        "descrizione": g("descrizione"), "youtube": g("youtube"), "maps_url": g("maps_url"),
        "data_visita": g("data_visita"),
    }
    pm = numero(g("prezzo_medio"))
    if pm is not None:
        l["prezzo_medio"] = int(pm) if pm == int(pm) else pm
    voti = {k: numero(g("voto_" + k)) for k in ("cibo", "servizio", "ambiente", "qualita_prezzo")}
    voti = {k: v for k, v in voti.items() if v is not None}
    if voti:
        l["voti"] = voti
    if elenco(g("galleria")):
        l["galleria"] = elenco(g("galleria"))
    piatti = {"consigliati": elenco(g("consigliati")), "da_evitare": elenco(g("da_evitare"))}
    if piatti["consigliati"] or piatti["da_evitare"]:
        l["piatti"] = piatti
    contatti = {k: g(k) for k in ("telefono", "sito", "instagram", "orari", "prenota_url") if g(k)}
    if contatti:
        l["contatti"] = contatti
    return l


def da_foglio(url):
    print("Scarico il foglio Google…")
    with urllib.request.urlopen(url, timeout=30) as risposta:
        testo = risposta.read().decode("utf-8-sig")
    locali = []
    for n, riga in enumerate(csv.DictReader(io.StringIO(testo)), start=1):
        l = riga_a_locale(riga, n)
        if not l["nome"] or l["voto"] is None:
            print(f"  riga {n + 1} saltata: servono almeno nome e voto")
            continue
        if l["lat"] is None or l["lng"] is None:
            print(f"  attenzione, «{l['nome']}» senza coordinate: non comparirà sulla mappa")
            l.pop("lat"), l.pop("lng")
        locali.append(l)
    return locali


# ---------------------------------------------------------------- Pagine

def assegna_slug(locali):
    usati = set()
    for l in locali:
        base = slug(l["nome"]) or f"locale-{l['id']}"
        s = base
        if s in usati:
            s = f"{base}-{slug(l['citta'])}"
        if s in usati:
            s = f"{base}-{l['id']}"
        usati.add(s)
        l["slug"] = s


def blocco_meta(sito, titolo, descrizione, percorso, immagine, tipo, in_cartella, dati_pagina):
    e = lambda t: html.escape(str(t), quote=True)
    righe = []
    if in_cartella:
        righe.append('<base href="../">')  # le pagine sono in una sottocartella: percorsi relativi alla radice
    righe += [
        f'<meta name="description" content="{e(descrizione)}">',
        f'<meta property="og:title" content="{e(titolo)}">',
        f'<meta property="og:description" content="{e(descrizione)}">',
        f'<meta property="og:type" content="{tipo}">',
        '<meta property="og:site_name" content="Francesco Zini">',
        '<meta property="og:locale" content="it_IT">',
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    if sito:
        righe.append(f'<link rel="canonical" href="{e(sito + "/" + percorso)}">')
        righe.append(f'<meta property="og:url" content="{e(sito + "/" + percorso)}">')
        if immagine:
            righe.append(f'<meta property="og:image" content="{e(sito + "/" + urllib.parse.quote(immagine))}">')
    dati = json.dumps(dati_pagina, ensure_ascii=False).replace("</", "<\\/")
    righe.append(f"<script>window.PAGE = {dati};</script>")
    return "\n  ".join(righe)


def applica(modello, titolo, meta, titolo_h2=None):
    out = modello.replace("<!--META-->", meta)
    out = re.sub(r"<title>.*?</title>", lambda _: f"<title>{html.escape(titolo)}</title>", out, count=1, flags=re.S)
    if titolo_h2 is not None:
        out = out.replace("<!--TITOLO-->La classifica", html.escape(titolo_h2))
    return out


def scrivi(percorso, contenuto):
    percorso.parent.mkdir(parents=True, exist_ok=True)
    percorso.write_text(contenuto, encoding="utf-8")


def main():
    imp = carica_impostazioni()
    dominio = (imp.get("dominio") or "").strip()
    sito = (imp.get("site_url") or "").strip().rstrip("/")
    if dominio and not sito:
        sito = "https://" + dominio
    if not sito:
        print("Nota: site_url vuoto in tools/impostazioni.json. Le pagine funzionano, ma anteprime di")
        print("      condivisione e sitemap richiedono l'indirizzo pubblico del sito.")

    if imp.get("sheet_csv_url"):
        locali = da_foglio(imp["sheet_csv_url"])
        if not locali:
            sys.exit("Il foglio non contiene locali validi: non modifico nulla.")
    else:
        locali = json.loads(DATI.read_text(encoding="utf-8"))

    ids = [l["id"] for l in locali]
    if len(ids) != len(set(ids)):
        sys.exit("Errore: ci sono id ripetuti in data/locali.json (ogni locale deve avere un id diverso).")

    assegna_slug(locali)
    nuovo = json.dumps(locali, ensure_ascii=False, indent=2) + "\n"
    if not DATI.exists() or DATI.read_text(encoding="utf-8") != nuovo:
        DATI.write_text(nuovo, encoding="utf-8")

    mod_locale = (ROOT / "locale.html").read_text(encoding="utf-8")
    mod_elenco = (ROOT / "elenco.html").read_text(encoding="utf-8")
    for nome, testo in (("locale.html", mod_locale), ("elenco.html", mod_elenco)):
        if "<!--META-->" not in testo:
            sys.exit(f"{nome}: manca il segnaposto <!--META--> nel <head>.")

    for cartella in ("locale", "citta", "categoria"):  # cartelle generate: si ricreano ogni volta
        shutil.rmtree(ROOT / cartella, ignore_errors=True)

    percorsi = []
    ordinati = sorted(locali, key=lambda l: (-l["voto"], l["nome"]))

    for l in locali:
        pagina = f"locale/{l['slug']}.html"
        foto = l.get("foto") or ""
        immagine = foto if foto and (ROOT / foto).exists() else "img/placeholder.jpg"
        titolo = f"{l['nome']} – {l['citta']} | Francesco Zini"
        meta = blocco_meta(sito, titolo, l["recensione"], pagina, immagine, "article", True, {"id": l["id"]})
        scrivi(ROOT / pagina, applica(mod_locale, titolo, meta))
        percorsi.append(pagina)

    def elenchi(campo, cartella, lock, titolo_fn, desc_fn):
        for valore in sorted({l[campo] for l in locali if l.get(campo)}):
            gruppo = [l for l in ordinati if l.get(campo) == valore]
            pagina = f"{cartella}/{slug(valore)}.html"
            titolo_h2 = titolo_fn(valore)
            titolo = f"{titolo_h2} | Francesco Zini"
            dati = {"preset": {campo if campo != "categoria" else "cat": valore}, "lock": lock, "titolo": titolo_h2}
            meta = blocco_meta(sito, titolo, desc_fn(valore, gruppo), pagina, None, "website", True, dati)
            scrivi(ROOT / pagina, applica(mod_elenco, titolo, meta, titolo_h2))
            percorsi.append(pagina)

    def desc(valore, g):
        return f"{len(g)} {'locale' if len(g) == 1 else 'locali'} recensiti da Francesco Zini, in ordine di voto. Il migliore: {g[0]['nome']} ({g[0]['voto']:g})."

    elenchi("citta", "citta", "citta", lambda v: f"Locali a {v}", desc)
    elenchi("categoria", "categoria", "cat", lambda v: f"{v}: la classifica", desc)

    # sitemap e robots
    if sito:
        oggi = date.today().isoformat()
        voci = ["index.html", "mappa.html"] + percorsi
        righe = ['<?xml version="1.0" encoding="UTF-8"?>',
                 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
        for v in voci:
            loc = sito + "/" + ("" if v == "index.html" else v)
            righe.append(f"  <url><loc>{html.escape(loc)}</loc><lastmod>{oggi}</lastmod></url>")
        righe.append("</urlset>")
        scrivi(ROOT / "sitemap.xml", "\n".join(righe) + "\n")
        scrivi(ROOT / "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {sito}/sitemap.xml\n")
    if dominio:
        scrivi(ROOT / "CNAME", dominio + "\n")

    print(f"Fatto: {len(locali)} locali, {len(percorsi)} pagine generate.")


if __name__ == "__main__":
    main()
