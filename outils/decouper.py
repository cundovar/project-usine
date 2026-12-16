"""Découpe les premiers plans des décors : pour chaque tracé de production/decoupes.json, écrit
medias/<image>-<calque>.webp, l'image gardée dans le polygone, bord adouci, recadrée sur sa boîte.
Affiche le cadre de chaque calque en fractions de l'image, à reporter dans la scène.

Usage : python3 outils/decouper.py visites/une-usine-deux-generations
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

visite = Path(sys.argv[1])
racine = Path(__file__).resolve().parent.parent
for d in json.loads((racine / "production" / "decoupes.json").read_text())["decoupes"]:
    image = Image.open(visite / "medias" / f"{d['image']}.webp").convert("RGBA")
    largeur, hauteur = image.size
    masque = Image.new("L", image.size, 0)
    ImageDraw.Draw(masque).polygon([tuple(p) for p in d["points"]], fill=255)
    masque = masque.filter(ImageFilter.GaussianBlur(1.2))
    image.putalpha(masque)
    xs = [p[0] for p in d["points"]]
    ys = [p[1] for p in d["points"]]
    boite = (max(0, min(xs) - 3), max(0, min(ys) - 3), min(largeur, max(xs) + 3), min(hauteur, max(ys) + 3))
    image.crop(boite).save(visite / "medias" / f"{d['image']}-{d['calque']}.webp", quality=90, method=6)
    cadre = [round(boite[0] / largeur, 5), round(boite[1] / hauteur, 5), round((boite[2] - boite[0]) / largeur, 5), round((boite[3] - boite[1]) / hauteur, 5)]
    print(json.dumps({"image": d["image"], "calque": d["calque"], "cadre": cadre}))
