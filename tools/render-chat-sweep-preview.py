import argparse, io, math, re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
W,H=336,90
COLS,ROWS=8,11
FRAMES=COLS*ROWS
S=3
X0,Y0=126,242
WIDTH,HEIGHT=1192,320
def load(path):
    src=Path(path).read_text().split('<g id="phase-0">')[0]
    dots=[[float(k) for k in m] for m in re.findall(r'cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"',src)]
    for a,b,r in dots:
        near=min(math.hypot(a-x,b-y) for x,y,_ in dots if (a,b)!=(x,y))
        peak=min(.467*near,r*1.14)
        yield ((a-X0)*W/WIDTH,(b-Y0)*H/HEIGHT,peak*.77*W/WIDTH,peak*W/WIDTH)
def frame(dots,theme,i):
    dark=theme=='dark'
    rgba=(255,255,255) if dark else (10,18,48)
    glow=(134,195,255) if dark else (64,109,172)
    bloom=Image.new('L',(W*S,H*S))
    body=Image.new('L',(W*S,H*S))
    bd,gd=ImageDraw.Draw(body),ImageDraw.Draw(bloom)
    t=i/(FRAMES-1)
    travel=.8*t+.2*(t*t*(3-2*t))
    center=117-144*travel
    for x,y,r,peak in dots:
        weight=math.exp(-.5*((y-center)/10.2)**2)
        r=r+(peak-r)*weight
        coords=tuple(round(v*S) for v in (x-r,y-r,x+r,y+r))
        alpha=(.76 if dark else .73)+(.24 if dark else .27)*weight
        bd.ellipse(coords,fill=round(255*alpha))
        if weight>.018:
            gd.ellipse(coords,fill=round((137 if dark else 82)*weight))
    # Rasterize mask coverage before coloring. The alpha of a bead is uniform;
    # the only soft edge is its antialiasing and the diffuse glow behind it.
    dims=(W,H)
    low=Image.new('RGBA',dims,glow)
    low.putalpha(bloom.filter(ImageFilter.GaussianBlur((2.5 if dark else 1.9)*S)).resize(dims,Image.Resampling.BOX))
    high=Image.new('RGBA',dims,rgba)
    high.putalpha(body.resize(dims,Image.Resampling.BOX))
    return Image.alpha_composite(low,high)
def atlas(dots,theme):
    im=Image.new('RGBA',(W*COLS,H*ROWS))
    for i in range(FRAMES):
        im.paste(frame(dots,theme,i),((i%COLS)*W,(i//COLS)*H))
    return im
def packaged_atlas(dots,theme):
    image=atlas(dots,theme).quantize(colors=32,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).convert('RGBA')
    # Palette quantization may raise clear background pixels to alpha 1.
    # Remove only that sub-visible floor; preserve the rest of the real glow.
    image.putalpha(image.getchannel('A').point(lambda a: 0 if a<=3 else a))
    return image
def preview(dots):
    preview=[]
    for i in range(FRAMES):
        im=Image.new('RGB',(390,162))
        ImageDraw.Draw(im).rectangle((0,0,390,80),fill='#0a1230')
        ImageDraw.Draw(im).rectangle((0,81,390,162),fill='#ffffff')
        for j,theme in enumerate(('dark','light')):
            a=frame(dots,theme,i).resize((112,30),Image.Resampling.BOX)
            im.paste(a,(18,24+81*j),a)
        preview.append(im)
    return preview
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('input')
    p.add_argument('mode',choices=['dark','light','preview'])
    args=p.parse_args()
    dots=list(load(args.input))
    import sys
    if args.mode=='preview':
        f=preview(dots)
        f[0].save(sys.stdout.buffer,'GIF',save_all=True,append_images=f[1:],duration=50,loop=0,optimize=True,disposal=1)
    else:
        packaged_atlas(dots,args.mode).save(sys.stdout.buffer,'WEBP',lossless=True,quality=85,method=6,exact=False)
