"""Blender 4.3. Coordinates in metres. X right, Y upstage, Z vertical."""
import bpy, math, random, os, json
from math import pi,cos,sin
from mathutils import Vector,Quaternion
from collections import defaultdict
random.seed(44)
bpy.ops.wm.read_factory_settings(use_empty=True)
out=os.path.abspath("underground")
source=os.environ.get("UG_SOURCE","/tmp/underground-master")
os.makedirs(source,exist_ok=True)
groups=defaultdict(lambda:[[],[],[]])
part="house"
def emit(v,f,c):
    V,F,C=groups[part]; start=len(V)
    V.extend(v); F.extend([tuple(start+i for i in face) for face in f])
    C.extend([tuple(int(c[i:i+2],16)/255 for i in (0,2,4))+(1,)]*len(v))
def box(x,y,z,w,d,h,c,ang=0):
    emit([(x+a*w*cos(ang)/2-b*d*sin(ang)/2,y+b*d*cos(ang)/2+a*w*sin(ang)/2,z+k*h/2)
          for k in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],
          [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def lathe(x,y,rings,c,n=12,rot=None):
    v=[];f=[]
    for j,(z,w,d,*shift) in enumerate(rings):
        for i in range(n):
            a=i*2*pi/n
            p=Vector((w*cos(a),d*sin(a),z))
            if rot:p=rot@p
            v.append((x+p.x+(shift[0] if shift else 0),y+p.y+(shift[1] if len(shift)>1 else 0),p.z))
            if j:
                k=(j-1)*n;i2=(i+1)%n
                f.append((k+i,k+i2,k+n+i2,k+n+i))
    f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
    emit(v,f,c)
def cyl(x,y,z,r,h,c,n=10):lathe(x,y,[(z,r,r),(z+h,r,r)],c,n)
def rod(a,b,r,c,n=6):
    a=Vector(a);b=Vector(b);v=b-a;q=v.to_track_quat('Z','Y')
    V=groups[part][0];k=len(V)
    lathe(a.x,a.y,[(0,r,r),(v.length,r,r)],c,n,q)
    for j in range(k,len(V)):
        x,y,z=V[j];V[j]=(x,y,z+a.z)
def line(points,r,c):
    for a,b in zip(points,points[1:]):rod(a,b,r,c)
def orb(x,y,z,w,d,h,c,n=12):
    lathe(x,y,[(z+h*sin(a),w*cos(a),d*cos(a)) for a in (-1.52,-1,-.55,0,.55,1,1.52)],c,n)
ink='120e22';gold='cc8546';cream='ffdc95';violet='bf55ff';pink='fa4fd3';ice='79dafa'
def bottle(x,y,z):
    r=random.uniform(.037,.067);h=random.uniform(.19,.34)
    lathe(x,y,[(z,r,r),(z+h*.57,r,r),(z+h*.72,r*.44,r*.44),(z+h,r*.44,r*.44)],random.choice(['90513b','dea244','649699','5a3d86','e2aa63']),8)
    cyl(x,y,z+h*.18,r*1.03,h*.28,random.choice([cream,'fff0cf','facb83','773459']),8)
    cyl(x,y,z+h,r*.48,.03,cream,8)
def table(x,y,z):
    box(x,y,z+.24,1.05,.64,.46,'211831')
    box(x,y,z+.49,1.1,.69,.04,gold)
    box(x,y,z+.54,1.13,.72,.07,'483054')
    for i in range(4):bottle(x-.36+i*.16,y+random.uniform(-.2,.2),z+.58)
    cyl(x+.33,y,z+.58,.084,.15,cream)
def booth(x,y,z,sign):
    box(x,y,z+.16,1.15,3.25,.3,'201429')
    box(x+sign*.48,y,z+.63,.23,3.25,1.08,'482444')
    for j in range(6):
        yy=y+(j-2.5)*.52
        box(x+sign*.36,yy,z+.8,.24,.506,.65,'66315d')
        box(x-sign*.12,yy,z+.36,.86,.51,.18,'542848')
        box(x+sign*.234,yy,z+1.04,.02,.45,.014,'ab6293')
    for a in (-1,1):box(x,y+a*1.56,z+.52,1.18,.18,.54,'56244f')
    box(x-sign*.581,y,z+.17,.022,3.18,.026,pink)
    table(x-sign*1.47,y,z)
def plant(x,y,z):
    lathe(x,y,[(z,.18,.18),(z+.52,.27,.27)],gold)
    for i in range(18):
        a=i*2.4;h=random.uniform(.85,1.6);r=random.uniform(.23,.61)
        line([(x,y,z+.5),(x+r*.5*cos(a),y+r*.5*sin(a),z+h),(x+r*cos(a),y+r*sin(a),z+h-.23)],.027,random.choice(['467465','a19852','756b34']))
def club():
    global part
    part='floor'
    box(0,0,-.19,16,15,.34,ink)
    for i in range(16):
        for j in range(15):
            x=i-7.5;y=j-7
            c=random.choice(['302143','291f3e','312442','362448'])
            if abs(x)<3 and -3<=y<3:c=random.choice(['563164','493369','402e60','553272'])
            box(x,y,0,.987,.987,.04,c)
    for y in [-7.5,7.5]:box(0,y,-.17,16,.018,.042,violet)
    for x in [-8,8]:box(x,0,-.17,.018,15,.042,violet)
    part='house'
    for s in [-1,1]:
        booth(s*7,-4.8,0,s);plant(s*7.45,-6.86,0)
        for y in (-2.95,-6.65):
            for x in (4.35,6.1):
                cyl(s*x,y,0,.055,.79,gold);orb(s*x,y,.79,.082,.082,.082,cream,8)
            line([(s*4.35,y,.75),(s*5.23,y,.52),(s*6.1,y,.75)],.032,'af2057')
        part='west' if s<0 else 'east'
        box(s*7.94,1,2.7,.15,13,5.4,ink)
        for j in range(60):
            box(s*7.84,-5.3+.21*j,2.66,.065,.082,5.29,random.choice(['31214b','57335e','302341']))
        for y in (-4.9,-2.1,1,4.2,6.8):
            box(s*7.68,y,2.65,.34,.49,5.3,'25132f')
            for j in [-1,1]:
                for z in (1.5,3.98):box(s*7.49,y+j*.14,z,.029,.041,1.76,cream)
        part='house'
    part='rear'
    box(0,7.45,2.78,16,.16,5.56,ink)
    for i in range(76):box(i*.21-7.86,7.32,2.7,.089,.08,5.35,random.choice(['392256','231937','643360']))
    for x in (-7,-5,-3,-1,1,3,5,7):
        for z in (1.3,4.28):
            box(x,7.2,z,.19,.17,2.43,gold)
            box(x,7.1,z,.067,.045,2.34,cream)
    part='gallery'
    box(0,5.93,2.68,15.75,3.12,.22,'312041')
    box(0,4.35,2.7,15.75,.07,.044,violet)
    box(-6.24,2.03,2.68,3.21,4.7,.22,'311c4b')
    for x in (-7.5,-5,-2.5,0,2.5,5,7.5):cyl(x,4.45,2.79,.035,.81,gold)
    rod((-7.5,4.45,3.6),(7.5,4.45,3.6),.042,cream)
    for y in (0,1.5,3,4.45):cyl(-4.7,y,2.78,.036,.82,gold)
    rod((-4.7,0,3.6),(-4.7,4.45,3.6),.039,cream)
    for x in (-5.6,-2.1,1.5,5.1):
        box(x,6.65,3.15,3,.94,.72,'582456')
        for i in range(7):
            box(x-1.26+i*.42,6.94,3.67,.41,.24,.75,'763568')
            box(x-1.26+i*.42,6.39,3.55,.41,.69,.11,'934478')
        table(x,5.25,2.79)
    plant(-6.5,1.25,2.79)
    part='glass'
    box(0,4.45,3.19,14.97,.025,.77,'8855c1')
    box(-4.7,2.25,3.19,.023,4.45,.77,'9976db')
    part='house'
    for j in range(15):
        h=(j+1)*2.79/15;y=-.46+j*.33
        box(5.89,y,h/2,1.89,.331,h,'322140')
        box(5.89,y-.165,h-.033,1.88,.028,.038,violet if j%2 else pink)
        if j%2==0:cyl(4.99,y,h,.029,.77,gold)
    rod((4.99,-.46,.956),(4.99,4.16,3.56),.034,cream)
    # Marble backbar, luminous bottle library and brushed brass footrest
    for y in (-.9,1.42,3.74):
        box(-7.45,y,1.37,.35,2.26,2.43,'43243b')
        for j in range(4):
            z=.82+.45*j
            box(-7.13,y,z,.48,2.24,.062,gold)
            box(-6.88,y,z,.018,2.23,.032,cream)
            for k in range(12):bottle(-7.08,y-1+k*.18,z+.04)
    box(-5.68,1.17,.56,.95,5.99,1.11,'241d36')
    for j in range(64):box(-5.19,-1.74+j*.092,.58,.049,.047,.88,random.choice([gold,'744753','91595b']))
    for h in (.12,1.02):box(-5.14,1.17,h,.035,5.95,.042,cream)
    box(-5.68,1.17,1.15,1.2,6.12,.14,'756077')
    for j in range(16):
        y=random.uniform(-1.7,4)
        line([(-6.27,y,1.223),(-5.73,y+.13,1.223),(-5.1,y-.07,1.223)],.009,'d6b7ac')
    for j in range(6):
        y=-1.36+j*.97
        bottle(-5.94,y,1.23);cyl(-4.48,y,0,.27,.055,gold);cyl(-4.48,y,.05,.065,.62,gold)
        cyl(-4.48,y,.67,.29,.13,'512a5e',16)
    # Raised booth, DJ mixer, twin subwoofers and LED equalizer
    for j in range(3):
        box(0,3.15+j*.24,.09+j*.14,6.9,.46,.18,'46325c')
        box(0,2.92+j*.24,.12+j*.14,6.9,.032,.033,ice)
    box(0,5,.23,6.9,2.76,.46,ink)
    box(0,4.12,1.01,4.24,1.03,1.12,'311849')
    for x in (-1,1):
        cyl(x,4.15,1.59,.39,.05,'938ab5',20);cyl(x,4.15,1.64,.31,.03,ink,20)
        cyl(x,4.15,1.67,.12,.02,ice)
    for i in range(6):
        for j in range(5):box(i*.115-.31,4+j*.093,1.62,.06,.04,.05,random.choice([cream,pink,ice]))
    for x in (-2.71,2.71):
        box(x,4.1,1.44,.89,.98,2.04,ink)
        for z in (.99,1.89):
            for r,y,c in [(.384,3.59,'775584'),(.34,3.57,'251b38'),(.16,3.54,'553b62')]:
                rod((x,y,z),(x,y-.03,z),r,c,18)
    for i in range(39):
        for j in range(8):
            box(i*.105-2,3.59,.65+j*.104,.087,.024,.084,random.choice([ice,pink,violet]) if j<4+3*sin(i*.5) else '54275f')
    for i in range(24):box(i*.26-3,5.32,1.56,.118,.1,1.92,random.choice([pink,violet,ice,'913cb3']))
    # Suspended stained-glass lobby lamps, gilded balcony and risers
    part='gallery'
    for x in (-7.45,-4.5,-1.45,1.45,4.5,7.45):
        for h in (2.58,2.77):
            box(x,4.318,h,2.91,.048,.027,'ffbc77')
        for k in range(3):
            box(x+.052*k,4.39,3.18,.021,.041,.82,'fcb574')
    for x in (-6.81,-3.41,0,3.41,6.81):
        box(x,6.95,4.16,.31,.24,2.78,'140f21')
        for j in range(7):
            box(x,6.811,3+j*.366,.22,.024,.21,cream if j%2 else gold)
    for y in (.38,1.5,2.85,4.1):
        box(-4.73,y,2.68,.054,1.13,.12,'ae69cc')
    part='house'
    for x in (-3.79,3.79):
        box(x,4,1.32,.49,.49,2.64,'1d112f')
        for j in range(6):
            for u in (-.15,.15):box(x+u,3.74,.26+j*.42,.042,.034,.285,cream)
        for z in (.12,2.53):box(x,4,z,.59,.57,.072,gold)
    for y in (-1.54,0,1.54,3.08):
        cyl(-5.47,y,1.25,.06,.126,'f5c476')
        cyl(-5.47,y,1.38,.028,.053,cream)
    for s in (-1,1):
        for y in (-6.69,-3.06):
            box(s*5.68,y,.23,2.19,.075,.44,'322239')
            box(s*5.68,y,.47,2.19,.083,.027,'ed94ff')
        for j in range(4):
            x=s*(5.56+j*.36)
            box(x,-6.31,.34,.327,.55,.56,'472348')
            box(x,-6.51,.69,.327,.22,.67,'653261')
        for j in range(5):
            x=s*(.28+j*.61)
            box(x,3.57,.5,.55,.025,.032,'fac5ff')
    part='canopy'
    for i in range(4):
        x=-3.15+i*2.1
        for y in (2.97,4.1):
            line([(x-1.03,y,2.64),(x,y-.56,2.64),(x+1.03,y,2.64),(x,y+.56,2.64),(x-1.03,y,2.64)],.031,'ec92ff')
    for x in (-3,0,3):box(x,2.37,2.63,.077,.077,.082,'fff5f9')
slots={'wind':'HV0949-010','tech':'FB8002-010','warm':'N1004486-091','force':'CW2288-001'}
anchors={'torso':(0,0,1.01),'head':(0,0,1.62)}
def figure():
    global part
    skin='b37250';black='181824';shine='48465a';dark='0c0c16'
    part='base_head'
    lathe(0,0,[(1.57,.12,.13),(1.62,.195,.195),(1.79,.258,.224),(1.92,.236,.215),(2.02,.165,.15),(2.05,.09,.09)],skin,18)
    part='hair_head'
    orb(0,.021,1.956,.26,.23,.14,'241622')
    for j in range(12):
        a=2*pi*j/12
        orb(.222*cos(a),.185*sin(a),1.94,.055,.062,.115,'211723',8)
    part='base_head'
    orb(0,-.22,1.735,.031,.024,.027,'965540',8)
    rod((-.052,-.212,1.68),(.052,-.212,1.68),.011,'5a262a')
    part='base_torso'
    cyl(0,0,1.45,.114,.2,skin)
    lathe(0,0,[(.94,.211,.143),(1.34,.234,.17),(1.48,.229,.16),(1.55,.113,.104)],'514550')
    part='warm_head'
    lathe(0,0,[(1.837,.278,.266),(1.95,.282,.267),(2.044,.247,.227),(2.116,.16,.16),(2.14,.069,.073)],black,20)
    lathe(0,0,[(1.482,.24,.213),(1.528,.21,.19),(1.57,.237,.204),(1.612,.213,.21),(1.71,.264,.258),(1.757,.273,.27)],black,20)
    for j in range(3):rod((-.14,-.146,1.527+j*.044),(.13,-.163,1.55+j*.041),.01,shine)
    for s in [-1,1]:
        orb(s*.203,.017,1.808,.093,.204,.18,black)
        part='base_head'
        orb(s*.094,-.215,1.796,.051,.017,.026,'ece2d7',8)
        orb(s*.09,-.232,1.796,.024,.012,.028,'261829',8)
        orb(s*.085,-.243,1.807,.007,.006,.009,'ffffff',6)
        rod((s*.037,-.235,1.828),(s*.154,-.2,1.849),.013,'240e10')
        orb(s*.25,0,1.739,.036,.042,.055,skin,8)
        part='warm_head'
        rod((s*.172,-.17,1.747),(s*.18,-.166,1.85),.034,black)
        orb(s*.258,-.096,1.731,.024,.02,.024,cream,8)
        # Stitched edge binding around the eye opening and lower neck folds.
        line([(0,-.272,1.752),(s*.087,-.261,1.75),(s*.174,-.212,1.763),(s*.2,-.194,1.821),(s*.147,-.235,1.847),(0,-.268,1.853)],.006,'4d495c')
        part='base_head'
        rod((s*.05,-.232,1.814),(s*.139,-.199,1.824),.009,'191023')
        part='jewel_head'
        cyl(s*.264,-.046,1.66,.016,.074,gold,7)
        orb(s*.264,-.046,1.66,.026,.025,.034,'fff1da',6)
    part='wind_torso'
    lathe(0,0,[(.915,.238,.174),(.955,.251,.18),(1.01,.268,.188),(1.07,.253,.185),(1.36,.277,.195),(1.47,.292,.174),(1.535,.218,.157),(1.59,.131,.148)],'252533',18)
    orb(0,.128,1.51,.289,.164,.191,black)
    for s in [-1,1]:
        line([(0,-.202,1.234),(s*.15,-.164,1.307),(s*.239,-.101,1.367)],.017,dark)
        line([(s*.144,-.167,1.57),(s*.25,.018,1.617),(s*.16,.24,1.616)],.047,black)
        rod((s*.126,-.17,1.05),(s*.214,-.111,1.189),.009,dark)
    line([(0,-.183,.94),(0,-.2,1.36),(0,-.151,1.588)],.009,'777282')
    box(.006,-.174,1.527,.02,.018,.063,'b4a7ac')
    for s,l in [(-1,'L'),(1,'R')]:
        x=.137*s
        anchors['arm'+l]=(s*.288,0,1.436);anchors['leg'+l]=(x,0,.98)
        part='base_arm'+l
        rod((s*.282,0,1.429),(s*.332,-.079,.959),.071,skin,10)
        orb(s*.33,-.091,.906,.078,.088,.104,skin,10)
        orb(s*.28,-.151,.933,.039,.047,.072,skin,8)
        part='wind_arm'+l
        lathe(s*.32,0,[(.965,.075,.092,0,-.088),(1.026,.09,.095,0,-.079),(1.13,.1,.113,0,-.036),(1.18,.086,.094,0,-.025),(1.216,.107,.111),(1.41,.115,.127,-s*.033),(1.475,.096,.11,-s*.043),(1.51,.048,.069,-s*.07)],'232333')
        cyl(s*.32,-.088,.96,.084,.046,dark)
        if s>0:rod((.412,-.043,1.254),(.387,-.048,1.423),.013,dark)
        part='base_leg'+l
        cyl(x,0,.123,.085,.88,skin)
        cyl(x,0,.588,.117,.387,'363240')
        part='tech_leg'+l
        lathe(x,0,[(.157,.082,.095),(.23,.09,.099),(.277,.109,.12),(.31,.094,.111),(.415,.113,.127),(.49,.103,.13,0,-.015),(.553,.122,.142),(.59,.118,.136),(.826,.149,.167),(.992,.131,.159)],'21212f',14)
        cyl(x,0,.164,.094,.072,black)
        if s>0:
            rod((.266,-.064,.67),(.266,-.083,.895),.017,dark)
            rod((.274,-.083,.892),(.288,-.082,.826),.007,'a19ba8')
        part='sock_leg'+l
        lathe(x,-.058,[(.022,.098,.169),(.078,.104,.176),(.134,.095,.144,0,.031),(.172,.084,.091,0,.058)],'463f52',10)
        part='force_leg'+l
        lathe(x,-.082,[(.024,.123,.222),(.055,.129,.227),(.087,.13,.223),(.11,.126,.22),(.145,.113,.209),(.172,.108,.144,0,.051),(.218,.097,.115,0,.086)],black,16)
        lathe(x,-.082,[(.021,.126,.226),(.055,.133,.23),(.081,.132,.229)],'30303c',16)
        for j in range(5):
            y=-.194+j*.031;z=.159+j*.014
            rod((x-.059,y,z),(x+.059,y,z+.004),.009,shine)
        for j in range(5):
            for k in range(2):cyl(x+.029*(j-2),-.242+k*.024,.143,.005,.007,dark,6)
        line([(x+s*.129,-.164,.118),(x+s*.13,-.104,.106),(x+s*.113,.018,.149),(x+s*.091,.069,.158)],.012,shine)
        # AF1 heel tab, stitch around the toe box and sole ridges
        box(x,.135,.141,.112,.022,.058,'30313d')
        for i in range(9):
            a=pi*i/8
            rod((x+.121*cos(a),-.102-.203*sin(a),.1),(x+.119*cos(a),-.102-.201*sin(a),.11),.004,'64606d',4)
        for i in range(7):box(x+s*.129,-.148+.022*i,.052,.008,.007,.033,'191827')
        box(x,-.201,.173,.054,.016,.015,'8f8797')
        part='tech_leg'+l
        line([(x+s*.114,-.09,.78),(x+s*.114,-.091,.64),(x+s*.1,-.067,.56),(x+s*.098,-.067,.39)],.006,'0d0d18')
        part='wind_arm'+l
        line([(s*.278,-.102,1.487),(s*.353,-.109,1.383),(s*.36,-.11,1.211),(s*.356,-.131,1.13)],.006,'3f3c4f')
        part='wind_torso'
        line([(s*.014,-.183,.962),(s*.013,-.202,1.36),(s*.013,-.153,1.568)],.006,'10111d')
        for i in range(3):
            line([(s*.19,-.136,1.02+i*.03),(s*.125,-.165,1.019+i*.03),(s*.086,-.173,1.028+i*.03)],.005,'171725')
    # Compact stitched check panels and tonal lace tag
    part='wind_torso'
    line([(.073,-.188,1.402),(.089,-.188,1.387),(.16,-.159,1.419)],.006,'9a99a0')
    part='warm_head'
    line([(.207,-.175,1.911),(.226,-.166,1.892),(.266,-.093,1.915)],.008,'ededec')
    part='tech_legR'
    line([(.105,-.17,.843),(.119,-.171,.831),(.192,-.16,.849)],.006,'77778b')
    part='shades_head'
    for s in (-1,1):
        box(s*.115,-.235,1.794,.204,.05,.103,'100e1a',s*.12)
        rod((s*.014,-.266,1.84),(s*.215,-.227,1.84),.009,'b88c63')
        rod((s*.098,-.264,1.821),(s*.139,-.251,1.821),.006,'ccccdb')
        rod((s*.2,-.21,1.81),(s*.26,.013,1.78),.013,ink)
    rod((-.03,-.265,1.815),(.03,-.265,1.815),.012,gold)
    part='mane_head'
    for i in range(13):
        a=-.46+4.05*i/12
        x=.239*cos(a);y=.24*sin(a)
        lathe(x,y,[(1.28+.092*cos(i),.03,.047,x*.38,.052),(1.54,.071,.069,x*.27,.061),(1.81,.074,.072),(1.96,.081,.077),(2.04,.054,.055,-x*.32)],'70213c' if i%2 else 'a3314e',8)
    part='cap_head'
    lathe(0,0,[(1.899,.3,.284),(2.037,.29,.274),(2.117,.171,.16),(2.146,.064,.055)],'3e2444',16)
    orb(0,-.24,1.906,.262,.234,.023,'432550')
    part='fur_torso'
    for i in range(16):
        a=pi*2*i/16
        orb(.286*cos(a),.17*sin(a),1.476+.033*sin(i*4),.085,.081,.078,'dfbfdd' if i%2 else 'c59ac7',7)
    part='phones_head'
    for s in [-1,1]:
        for i,c in enumerate([black,shine,'d490ff',ink]):
            rod((s*(.242+i*.024),0,1.782),(s*(.268+i*.024),0,1.782),.133-i*.013,c,14)
        line([(s*.292,0,1.827),(s*.287,0,1.975),(s*.21,0,2.089),(0,0,2.154)],.025,black)
    part='chain_torso'
    for i in range(21):
        a=i*pi/20
        h=1.51-.226*sin(a)
        lathe(.244*cos(a),-.207*sin(a),[(h-.023,.006,.006),(h,.022,.021),(h+.023,.006,.006)],cream if i%2 else 'fffbce',5)
    box(0,-.222,1.252,.047,.033,.068,cream)
def build(rig=False):
    objs=[];bones={}
    if rig:
        for k,p in anchors.items():
            e=bpy.data.objects.new(k,None);bpy.context.collection.objects.link(e);e.location=p;e.empty_display_size=.1;bones[k]=e
    mat=bpy.data.materials.new("Pigment");mat.use_nodes=True
    tree=mat.node_tree;vc=tree.nodes.new("ShaderNodeVertexColor");vc.layer_name='Color'
    tree.links.new(vc.outputs[0],tree.nodes.get("Principled BSDF").inputs["Base Color"])
    for k,(v,f,c) in groups.items():
        mesh=bpy.data.meshes.new(k);mesh.from_pydata(v,[],f);mesh.update()
        color=mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="POINT")
        for attr,val in zip(color.data,c):attr.color_srgb=val
        obj=bpy.data.objects.new(k,mesh);bpy.context.collection.objects.link(obj)
        if rig:
            bone=bones[k.split('_')[1]];obj.parent=bone;obj.location=-bone.location
            for poly in mesh.polygons:poly.use_smooth=True
        mesh.materials.append(mat);objs.append(obj)
    groups.clear()
    return objs+list(bones.values())
def export(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out+'/'+name+'.glb',use_selection=True,export_animations=False,export_materials='EXPORT',export_yup=True)
club();venue=build();export(venue,'club')
figure();people=build(True);export(people,'resident')
for slot in slots:
    export([o for o in people if o.name.startswith(slot+'_') or o.type=='EMPTY'],slot)
for label,callback in [('lounge',lambda:booth(0,0,0,1)),('bottle',lambda:bottle(0,0,0))]:
    part=label
    callback(); pieces=build()
    export(pieces,label)
    for o in pieces:o.hide_render=True;o.hide_set(True)
export([o for o in people if o.name.startswith('chain_') or o.type=='EMPTY'],'chain')
for o in people:
    if not o.parent:o.location.y-=2
bpy.ops.object.camera_add(location=(4,-9,4))
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.6
cam.rotation_euler=(Vector((0,-2,1))-cam.location).to_track_quat('-Z','Y').to_euler()
bpy.context.scene.camera=cam
bpy.ops.object.light_add(type='AREA',location=(0,-3,5));bpy.context.object.data.energy=480
for i,file in enumerate(os.environ.get("UG_PHOTOS","").split(os.pathsep)):
    if not file:continue
    img=bpy.data.images.load(os.path.abspath(file));img.pack()
    obj=bpy.data.objects.new("Study."+str(i),None);obj.empty_display_type='IMAGE';obj.data=img
    obj.location=(i*2.7,0,1.2);obj.rotation_euler.x=pi/2;obj.empty_display_size=2.4
    bpy.context.collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath=source+"/Underground-v1.blend",compress=True)
