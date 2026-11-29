#!/usr/bin/env python3
"""
ottimizza_foto.py – Prepara le foto per il sito.

  1. Metti le foto originali (qualsiasi dimensione) in img/originali/
  2. Esegui:  python3 tools/ottimizza_foto.py
  3. Trovi le versioni leggere in WebP:
       img/<nome>.webp         foto grande (max 1600 px)  -> da scrivere nel campo "foto"
       img/thumb/<nome>.webp   miniatura (max 640 px)     -> usata in automatico da classifica e mappa

Il nome del file viene "ripulito" (minuscolo, senza spazi né accenti).
Richiede Pillow:  pip install pillow
Le foto già convertite e non modificate vengono saltate.
"""
import re
import sys
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Manca Pillow. Installalo con:  pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
ORIGINALI = ROOT / "img" / "originali"
GRANDI = ROOT / "img"
MINIATURE = ROOT / "img" / "thumb"
ESTENSIONI = {".jpg", ".jpeg", ".png", ".webp"}


def nome_pulito(testo):
    t = unicodedata.normalize("NFD", testo)
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-") or "foto"


def salva(immagine, percorso, lato):
    copia = immagine.copy()
    copia.thumbnail((lato, lato))
    copia.save(percorso, "WEBP", quality=82, method=6)


def main():
    ORIGINALI.mkdir(parents=True, exist_ok=True)
    MINIATURE.mkdir(parents=True, exist_ok=True)
    file = [p for p in sorted(ORIGINALI.iterdir()) if p.suffix.lower() in ESTENSIONI]
    if not file:
        print("Nessuna foto in img/originali/")
        return
    for p in file:
        nome = nome_pulito(p.stem)
        grande, piccola = GRANDI / f"{nome}.webp", MINIATURE / f"{nome}.webp"
        if grande.exists() and piccola.exists() and grande.stat().st_mtime >= p.stat().st_mtime:
            print(f"  salto {p.name} (già pronta)")
            continue
        with Image.open(p) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")  # rispetta la rotazione dello smartphone
            salva(im, grande, 1600)
            salva(im, piccola, 640)
        prima, dopo = p.stat().st_size / 1024, grande.stat().st_size / 1024
        print(f"  {p.name} -> img/{nome}.webp   {prima:.0f} KB -> {dopo:.0f} KB")
    print("Fatto. Nel campo \"foto\" scrivi, ad esempio:  img/nome-foto.webp")


if __name__ == "__main__":
    main()
