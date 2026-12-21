from PIL import Image,ImageDraw,ImageFilter,ImageChops
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, binary_fill_holes, label
import math,random,json,subprocess,sys
W,H=336,90
S=4
N=88
def bez(a,b,c,d,t):
 s=1-t
 return tuple(s**3*a[i]+3*s*s*t*b[i]+3*s*t*t*c[i]+t**3*d[i] for i in range(2))
def path(draw, start, segments):
 a=(start[0],start[1]); r=start[2]
 for b,c,last in segments:
  d=last[:2];nr=last[2]
  for j in range(80):
   t=j/79;x,y=bez(a,b,c,d,t);rad=r+(nr-r)*t
   draw.ellipse(tuple(round(v*S) for v in (x-rad,y-rad,x+rad,y+rad)),fill=255)
  a=d;r=nr
def reference_mask(crop):
    raw=np.asarray(Image.open('source-full.png').convert('RGB').crop(crop),dtype=np.float32)
    # Red-channel contrast isolates the luminous LED cells from the cobalt field.
    r=raw[:,:,0]; local=r-gaussian_filter(r,2.15)
    lights=(local>29) & (r>92)
    envelope=gaussian_filter(lights.astype(np.float32),4.15)
    core=envelope>.071
    labs,count=label(core)
    keys,n=np.unique(labs[labs>0],return_counts=True)
    core=labs==keys[n.argmax()]
    taper=gaussian_filter(core.astype(np.float32),.85)
    return Image.fromarray(np.uint8(taper*255),'L')
def glyphs(adjust_t=True):
    # Recover the five original shapes from our earlier SF Pro Rounded render.
    # Isolate the pearl-white dot cores; the blue backdrop never enters the mask.
    from scipy.ndimage import map_coordinates
    src=Image.open('/workspace/scratch/5d7e73cce443/Chats-SF-Rounded-transparent.png').convert('RGBA')
    m=Image.new('L',(W*S,H*S))
    groups=[
      ((40,42,331,354),(0,3,74,83)),
      ((338,48,584,354),(78,4,61,82)),
      ((586,112,820,354),(142,19,65,67)),
      ((821,67,993,354),(211,11,56,75)),
      ((991,112,1219,354),(271,26,53,60)),
    ]
    for j,(crop,(x,y,w,h)) in enumerate(groups):
      a=np.asarray(src.crop(crop),dtype=np.float32)
      cores=(a[:,:,0]>205)&(a[:,:,1]>228)&(a[:,:,3]>125)
      density=gaussian_filter(cores.astype(np.float32),4.1)
      # A low-amplitude continuous warp puffs the contours, not the dot grid.
      # Side walls breathe by less than 0.65 logical pixel at 3× scale.
      yy,xx=np.indices(density.shape,dtype=np.float32)
      nx=xx/(density.shape[1]-1);ny=yy/(density.shape[0]-1)
      sx=xx + 4.8*np.sin(6.3*ny+.71*j)+2.5*np.sin(13.7*ny+2.2*nx+j*.38)
      sy=yy + 4.1*np.sin(5.7*nx+.8*j)-2.2*np.sin(10.3*nx+1.5*ny+.52*j)
      warped=map_coordinates(density,[sy,sx],order=1,mode='constant',cval=0)
      softened=np.clip((warped-.132)/.145,0,1)
      mask=Image.fromarray(np.uint8(softened*255),'L').resize((w*S,h*S),Image.Resampling.LANCZOS)
      if j==3 and adjust_t:
        # Optical correction is confined to t: retain the crossbar endpoints
        # and baseline, but match h's downstroke and lighten the arm vertically.
        mm=np.asarray(mask,dtype=np.float32)
        py,px=np.indices(mm.shape,dtype=np.float32)
        gx=x+px/S;gy=y+py/S
        bell=np.exp(-.5*((gy-52)/14.0)**2)
        foot=np.exp(-.5*((gy-74)/5.3)**2)
        width=1-.20*bell-.16*foot
        sx=px+(gx-235.2)*(1/width-1)*S
        outside=np.clip((np.abs(gx-235.2)-9.5)/12,0,1)
        feather=np.exp(-.5*((gy-34)/9.0)**2)
        sy=py+(gy-34)*outside*feather*.45*S
        mm=map_coordinates(mm,[sy,sx],order=1,mode='constant',cval=0)
        mask=Image.fromarray(np.uint8(mm),'L')
      m.paste(255,(x*S,y*S),mask)
    # Re-open the two small a counter spaces at 112px; otherwise the LED lattice
    # can bridge the original rounded notch at this tiny physical size.
    d=ImageDraw.Draw(m)
    d.rounded_rectangle(tuple(round(v*S) for v in (138,39,177,50)),radius=round(5.5*S),fill=0)
    d.ellipse(tuple(round(v*S) for v in (162,59,181,74)),fill=0)
    return m
def make_dots_from(m):
 rng=random.Random(1122294)
 dots=[]
 def ink(x,y):return m.getpixel((min(W*S-1,max(0,round(x*S))),min(H*S-1,max(0,round(y*S)))))>100
 # The reference uses a regular LED lattice with organic stroke edges, not a gridded font.
 for row,y in enumerate([j*5.30+2.4 for j in range(17)]):
  for col,x in enumerate([j*5.30+1.7 for j in range(63)]):
   xx=x+rng.uniform(-.22,.22); yy=y+rng.uniform(-.20,.20)
   cover=sum(ink(xx+dx,yy+dy) for dx,dy in [(0,0),(-2.45,0),(2.45,0),(0,-2.45),(0,2.45),(-1.7,-1.7),(1.7,1.7),(-1.7,1.7),(1.7,-1.7)])
   if cover<3:continue
   radius=1.10+.63*(cover/9)**.55+rng.uniform(-.06,.06)
   if cover<=4:radius*=.82
   peak=radius*1.45
   dots.append((xx,yy,radius,peak,cover))
 for j,(x,y,r,pk,cover) in enumerate(dots):
  near=min(math.hypot(x-a,y-b) for i,(a,b,*_) in enumerate(dots) if i!=j)
  dots[j]=(x,y,r,min(pk,near*.462),cover)
 return dots
def make_dots():
 old=make_dots_from(glyphs(False))
 new=make_dots_from(glyphs(True))
 belongs=lambda p: 208<=p[0]<267
 out=[p for p in old if not belongs(p)]+[p for p in new if belongs(p)]
 for j,(x,y,r,pk,cover) in enumerate(out):
  if not belongs(out[j]): continue
  near=min(math.hypot(x-a,y-b) for k,(a,b,*_) in enumerate(out) if k!=j)
  out[j]=(x,y,r,min(pk,near*.462),cover)
 return out
def bead_frame(dots,theme,i):
 dark=theme=='dark'; ink=(239,255,255) if dark else (10,18,48)
 glow=(108,186,255) if dark else (75,120,187)
 body=Image.new('L',(W*S,H*S));gl=Image.new('L',(W*S,H*S));bounds=Image.new('L',(W*S,H*S))
 body_draw=ImageDraw.Draw(body);gl_draw=ImageDraw.Draw(gl);bounds_draw=ImageDraw.Draw(bounds)
 t=i/(N-1); center=117-144*(.8*t+.2*t*t*(3-2*t))
 for x,y,rad,peak,depth in dots:
  wave=math.exp(-.5*((y-center)/10.2)**2);r=rad+(peak-rad)*wave
  oval=tuple(round(v*S) for v in (x-r,y-r,x+r,y+r))
  edge=(depth/9)**.56
  alpha=(.67+.24*edge if dark else .65+.24*edge)+(.11+.14*(1-edge))*wave
  body_draw.ellipse(oval,fill=min(255,round(alpha*255)))
  if wave>.11:
   gl_draw.ellipse(oval,fill=round((104 if dark else 49)*wave**1.45*(.65+.35*edge)))
   reach=r+2.15
   bounds_draw.ellipse(tuple(round(v*S) for v in (x-reach,y-reach,x+reach,y+reach)),fill=255)
 def clean(m):return m.resize((W,H),Image.Resampling.BOX).point(lambda a:0 if a<=3 else a)
 blur=ImageChops.multiply(gl.filter(ImageFilter.GaussianBlur((1.35 if dark else 1.15)*S)),bounds)
 out=Image.new('RGBA',(W,H),glow);out.putalpha(clean(blur))
 solid=Image.new('RGBA',(W,H),ink);solid.putalpha(clean(body))
 out=Image.alpha_composite(out,solid)
 return out
def bg(theme):
 p=Path('plate-'+theme+'.png')
 if p.exists():
  im=Image.open(p).convert('RGBA');pos=json.loads(Path('pos-'+theme+'.json').read_text());dpr=im.width/390
  im=im.resize((1170,255),Image.Resampling.LANCZOS)
  return im,(round(pos['x']*3),round(pos['y']*3))
 else:return Image.new('RGBA',(1170,255),'#0a1230' if theme=='dark' else '#fff'),(54,60)
def render(dots):
 size=(1170,510)
 p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size','1170x510','-framerate','20','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','Chats-Reference-Shaped-Preview.mp4'],stdin=subprocess.PIPE)
 prepared=[bg(x) for x in ('dark','light')]
 for i in range(N):
  im=Image.new('RGBA',size)
  for j,(theme,(plate,pos)) in enumerate(zip(('dark','light'),prepared)):
   copy=plate.copy();copy.alpha_composite(bead_frame(dots,theme,i),pos)
   im.alpha_composite(copy,(0,j*255))
  if i in (0,26,42,53):im.save(f'preview-{i}.png')
  p.stdin.write(im.convert('RGB').tobytes())
 p.stdin.close();assert p.wait()==0
if __name__=='__main__':
 dots=make_dots()
 print('beads',len(dots),'median growth',sorted(pk/r for x,y,r,pk,d in dots)[len(dots)//2],flush=True)
 render(dots)
