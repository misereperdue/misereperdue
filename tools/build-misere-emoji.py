#!/usr/bin/env python3
"""Build the fixed v61 WebP atlases and native-input bitmap font from an ordered source ZIP plus optional appended PNGs.
Requires Pillow and fontTools. The TSV order is a wire-format invariant.
Use --append additions.zip or --replace revisions.zip to update only the supplied art.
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
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables.sbixGlyph import Glyph
from fontTools.ttLib.tables.sbixStrike import Strike

base = Path(__file__).resolve().parent.parent / "emoji/misere/v61"
rows = [line.split("|") for line in (base / "catalog.tsv").read_text().splitlines()]
assert 61 <= len(rows) <= 256, "v61 uses private-use code points U+E100–U+E1FF"
size, cols, per = 112, 4, 16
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
optics = []
atlases = [Image.new("RGBA", (size*cols, size*cols)) for _ in range((len(rows)+per-1)//per)]
args = sys.argv[1:]
append = args[0] == "--append"
replace = args[0] == "--replace"
if append or replace:
    args = args[1:]
font = fb.font
start = 0
if append or replace:
    previous = json.loads((base / "catalog.json").read_text())
    start = len(previous)
    assert (0 < start < len(rows)) if append else (start == len(rows)), "catalog does not match the requested update"
    prefix = [[re.sub(r"[^a-z0-9]+", "_", row[0].lower()), *row[1:]] for row in rows[:start]]
    assert [row[:-1] for row in previous] == prefix, "existing catalog rows must stay in order"
    optics = [row[-1] for row in previous]
    font = TTFont(base / "input.woff", recalcTimestamp=False)
    assert font.getGlyphOrder() == ne[:start+1], "existing input glyph order does not match the catalog"
    # Load the existing tables with their original glyph order, then extend
    # both Unicode maps and the existing bitmap strike in place.
    glyf, metrics, cmap, sbix = (font[tag] for tag in ("glyf","hmtx","cmap","sbix"))
    assert set(sbix.strikes) == {36}
    strike = sbix.strikes[36]
    font.setGlyphOrder(ne)
    for i in range(start, len(rows)):
        glyph = ne[i+1]
        glyf.glyphs[glyph] = TTGlyphPen(None).glyph()
        metrics.metrics[glyph] = (1250, 0)
        for table in cmap.tables:
            if table.isUnicode():
                table.cmap[0xe100+i] = glyph
    for page in range((start+per-1)//per):
        with Image.open(base / ("art-%d.webp" % page)) as existing:
            atlases[page] = existing.convert("RGBA")

# v61 optics: the belt in particular contained transparent outliers around
# the real art. Measure the substantial ink, while keeping a soft margin so
# shadows, stems and fine details are not cut off.
def optical_crop(art):
    a = art.getchannel("A")
    support = a.point(lambda v: 255 if v >= 48 else 0)
    core = support.getbbox() or art.getbbox()
    ink = a.crop(core)
    l,t,r,b = core
    def bounds(projection):
        weights=list(projection.getdata())
        limit=sum(weights)*.003
        low=0
        while low<len(weights)-1 and limit>weights[low]:
            limit-=weights[low]
            low+=1
        limit=sum(weights)*.003
        high=len(weights)
        while high>low+1 and limit>weights[high-1]:
            high-=1
            limit-=weights[high]
        return low,high
    x,X=bounds(ink.resize((ink.width,1),Image.Resampling.BOX))
    y,Y=bounds(ink.resize((1,ink.height),Image.Resampling.BOX))
    margin=max(2,round(max(ink.size)*.016))
    return art.crop((max(0,l+x-margin),max(0,t+y-margin),min(art.width,l+X+margin),min(art.height,t+Y+margin)))

def center_of_ink(piece):
    a=piece.getchannel("A").point(lambda v: 0 if v<32 else v)
    def center(projection, extent):
        bins=list(projection.getdata())
        return sum((i+.5)*v for i,v in enumerate(bins))/sum(bins) if sum(bins) else extent*.5
    return center(a.resize((a.width,1),Image.Resampling.BOX),a.width),center(a.resize((1,a.height),Image.Resampling.BOX),a.height)

changed_pages = set()
with ZipFile(args[0]) as z:
    extra = {Path(path).name: Path(path) for path in args[1:]}
    offered = set(z.namelist()) | set(extra)
    entries = {r[0] + ".png" for r in rows}
    assert set(z.namelist()).isdisjoint(extra)
    if replace:
        assert offered and offered <= entries, "replacement PNGs must have existing catalog filenames"
        selection = [i for i, row in enumerate(rows) if row[0] + ".png" in offered]
    else:
        assert offered == {r[0] + ".png" for r in rows[start:]}, "wrong version of emoji pack"
        selection = range(start, len(rows))
    for i in selection:
        file = rows[i][0]
        name=file+".png"
        art=Image.open(extra[name] if name in extra else io.BytesIO(z.read(name))).convert("RGBA")
        crop=optical_crop(art)
        density=ImageStat.Stat(crop.getchannel("A")).mean[0]/255
        ratio=min(crop.size)/max(crop.size)
        # Keep proportions. Give lighter/thinner art slightly more room
        # than already-heavy circles like the tennis ball.
        lift=max(0,min(7,round(7*(.84-density)+8*(.75-ratio))))
        tune={"LV-Belt":-2,"Yankees":2,"Blue-Jays":2,"AP-Swatch":2,"Chanel-Ball":-2}.get(file,0)
        for dim in (size,60):
            piece=crop.copy()
            target=2*min(55,52+lift//2+tune//2) if dim==size else min(57,48+lift+tune)
            piece.thumbnail((target,target),Image.Resampling.LANCZOS)
            cx,cy=center_of_ink(piece)
            if dim!=size:
                # Narrow glyphs should not reserve the same advance as a wide car.
                span=piece.width+9
                font["hmtx"].metrics[ne[i+1]]=(round(span*1000/36),0)
                tile=Image.new("RGBA",(span,piece.height))
                tile.alpha_composite(piece,((span-piece.width)//2,0))
                visible=piece.getchannel("A").point(lambda v:255 if v>=40 else 0).getbbox()
                mid_y=(visible[1]+visible[3])/2 if visible else piece.height/2
                # Align the visible artwork, not its transparent canvas, to the native row.
                baseline=round(13-(piece.height-mid_y))
            else:
                tile=Image.new("RGBA",(dim,dim))
                tile.alpha_composite(piece,(max(0,min(dim-piece.width,round(dim*.5-cx))),max(0,min(dim-piece.height,round(dim*.5-cy)))))
            if dim==size:
                entry=i%per
                x0,y0,x1,y1=tile.getchannel("A").point(lambda v:255 if v>=40 else 0).getbbox()
                # Store the visible footprint in normalized units. The inline renderer
                # leaves a small optical margin and paints the original square tile.
                geometry = [round(f/size,5) for f in (x1-x0,(x0+x1)/2,(y0+y1)/2)]
                if replace:
                    optics[i] = geometry
                else:
                    optics.append(geometry)
                offset = ((entry%cols)*size,(entry//cols)*size)
                atlases[i//per].paste(tile,offset)
                changed_pages.add(i//per)
            else:
                bits=io.BytesIO()
                tile.save(bits, "PNG", optimize=True)
                g=ne[i+1]
                strike.glyphs[g]=Glyph(glyphName=g,originOffsetX=0,originOffsetY=baseline,graphicType="png ",imageData=bits.getvalue())
sbix.strikes={36:strike}
font["sbix"]=sbix
font.flavor="woff"
font.save(base/"input.woff")
for i in sorted(changed_pages):
    # Lossless for the existing partial page: its decoded pixels must survive.
    options = {"lossless":True,"exact":True} if replace or (append and i == start//per and start % per) else {"quality":92}
    atlases[i].save(base/("art-%d.webp"%i),"WEBP",method=6,**options)
catalog=[[re.sub(r"[^a-z0-9]+","_",r[0].lower()),*r[1:],geometry] for r,geometry in zip(rows,optics)]
(base/"catalog.json").write_text(json.dumps(catalog,ensure_ascii=False,separators=(",",":"))+"\n")
