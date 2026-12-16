#!/usr/bin/env python3
"""Build the fixed v61 WebP atlases and native-input bitmap font from Emojis-61-v3.zip.
Requires Pillow and fontTools. The TSV order is a wire-format invariant.
"""
import io
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile
from PIL import Image, ImageStat
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables.sbixGlyph import Glyph
from fontTools.ttLib.tables.sbixStrike import Strike

base = Path(__file__).resolve().parent.parent / "emoji/misere/v61"
rows = [line.split("|") for line in (base / "catalog.tsv").read_text().splitlines()]
assert len(rows) == 61
size, cols, per = 56, 4, 16
ne = [".notdef"] + ["pocket" + str(i) for i in range(len(rows))]
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(ne)
fb.setupCharacterMap({0xe100 + i: ne[i + 1] for i in range(len(rows))})
fb.setupGlyf({name: TTGlyphPen(None).glyph() for name in ne})
fb.setupHorizontalMetrics({name: (1250, 0) for name in ne})
fb.setupHorizontalHeader(ascent=820, descent=-180)
fb.setupNameTable({"familyName":"Misere Pocket","styleName":"Regular","uniqueFontIdentifier":"MiserePocket61","fullName":"Misere Pocket Regular","psName":"MiserePocket-Regular"})
fb.setupOS2(sTypoAscender=820, sTypoDescender=-180, usWinAscent=820, usWinDescent=180)
fb.setupPost()
sbix = newTable("sbix")
strike = Strike(ppem=36, resolution=72)
atlases = [Image.new("RGBA", (size*cols, size*cols)) for _ in range((len(rows)+per-1)//per)]
with ZipFile(sys.argv[1]) as z:
    assert set(z.namelist()) == {r[0] + ".png" for r in rows}, "wrong version of emoji pack"
    for i, (file, label, category, aliases) in enumerate(rows):
        art=Image.open(io.BytesIO(z.read(file+".png"))).convert("RGBA")
        # Use the original art, trimming only transparent margins.
        crop=art.crop(art.getbbox())
        # Sparser silhouettes need more visual weight than round, full
        # silhouettes at the same em size (caps, vehicles and thin bands).
        density=ImageStat.Stat(crop.getchannel("A")).mean[0]/255
        ratio=min(crop.size)/max(crop.size)
        lift=max(0,min(6,round(7*(.78-density)+8*(.72-ratio))))
        for dim in (size,54):
            piece=crop.copy()
            target=(size-5+min(4,lift)) if dim==size else 46+lift
            piece.thumbnail((target,target),Image.Resampling.LANCZOS)
            # Preserve line height and set real character advance from the
            # painted width rather than adding empty space beside narrow art.
            if dim!=size:
                span=max(43,piece.width+3)
                fb.font["hmtx"].metrics[ne[i+1]]=(round(span*1000/36),0)
                tile=Image.new("RGBA",(span,piece.height))
                tile.alpha_composite(piece,((span-piece.width)//2,0))
            else:
                tile=Image.new("RGBA",(dim,dim))
                tile.alpha_composite(piece,((dim-piece.width)//2,(dim-piece.height)//2))
            if dim==size:
                entry=i%per
                atlases[i//per].alpha_composite(tile,((entry%cols)*size,(entry//cols)*size))
            else:
                bits=io.BytesIO()
                tile.save(bits, "PNG", optimize=True)
                g=ne[i+1]
                strike.glyphs[g]=Glyph(glyphName=g,originOffsetX=0,originOffsetY=round(13-piece.height/2),graphicType="png ",imageData=bits.getvalue())
sbix.strikes={36:strike}
fb.font["sbix"]=sbix
fb.font.flavor="woff"
fb.save(base/"input.woff")
for i,atlas in enumerate(atlases):
    atlas.save(base/("art-%d.webp"%i),"WEBP",quality=86,method=6)
catalog=[[re.sub(r"[^a-z0-9]+","_",r[0].lower()),*r[1:]] for r in rows]
(base/"catalog.json").write_text(json.dumps(catalog,ensure_ascii=False,separators=(",",":"))+"\n")
