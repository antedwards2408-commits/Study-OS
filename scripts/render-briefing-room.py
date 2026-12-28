"""Renders the pictures of /dualgiven: src/images/briefing-room and the link preview.

Needs Blender's Python module (pip install bpy, with the Python version it asks for) and
YoungSerif-Regular.ttf from Google Fonts. The name on the wall is in the `text(...)` calls.

  python scripts/render-briefing-room.py MODE out.png YoungSerif-Regular.ttf 1 100

MODE: wide, tall, end, desk, d0 to d3 (the desk's four parts), plane, og. The last two numbers
are the scale and the samples; 0.4 and 24 make a quick draft. Save the results as webp.
"""
import bpy,sys,math,os
from mathutils import Vector,Matrix,Euler
mode,out,font,scale,samples=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]),int(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;C=S.collection
FONT=bpy.data.fonts.load(os.path.abspath(font))
def lin(h):
    h=h.lstrip('#');v=[int(h[i:i+2],16)/255 for i in(0,2,4)]
    return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v)+(1,)
def mat(n,col,rough=.5,metal=0,coat=0,trans=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat;b.inputs['Transmission Weight'].default_value=trans;return m
def wood(n,a,b,sc=(1,14,14),rough=.45,boards=None):
    m=mat(n,a,rough);t=m.node_tree;N=t.nodes;L=t.links;bs=N['Principled BSDF']
    tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=sc
    no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=2.2;no.inputs['Detail'].default_value=7;no.inputs['Distortion'].default_value=.6
    cr=N.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.32;cr.color_ramp.elements[0].color=lin(a);cr.color_ramp.elements[1].position=.7;cr.color_ramp.elements[1].color=lin(b)
    L.new(tc.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],no.inputs['Vector']);L.new(no.outputs['Fac'],cr.inputs[0]);src=cr.outputs[0]
    if boards:
        br=N.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=boards[0];br.inputs['Row Height'].default_value=boards[1];br.inputs['Mortar Size'].default_value=.003
        br.inputs['Color1'].default_value=(1,1,1,1);br.inputs['Color2'].default_value=(.72,.72,.72,1);br.inputs['Mortar'].default_value=(.12,.1,.09,1)
        mx=N.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1
        L.new(tc.outputs['Object'],br.inputs['Vector']);L.new(src,mx.inputs[6]);L.new(br.outputs['Color'],mx.inputs[7]);src=mx.outputs[2]
    L.new(src,bs.inputs['Base Color']);return m
WALL=mat('wall','#4fa9d6',.9);WHITE=mat('white','#f6f2ea',.45,coat=.2);RED=mat('red','#d5321f',.38,coat=.3);INK=mat('ink','#1b1715',.45);STEEL=mat('steel','#d8d8d8',.18,1);BRASS=mat('brass','#c9973f',.3,1)
PAPER=mat('paper','#fbf6ea',.85);BOARD=mat('board','#fbfaf6',.2,coat=.5);GLASS=mat('glass','#24404f',.08,coat=1);ORANGE=mat('orange','#f08a1d',.5);YEL=mat('yel','#f2b739',.45);NAVY=mat('navy','#1d3b57',.6);GREY=mat('grey','#8b857c',.6);LINE=mat('line','#8bb6cc',.8);GREEN=mat('green','#1d6146',.6)
TOP=wood('top','#6a3a1c','#a4652f',(1.2,16,16));FLOOR=wood('floor','#a9602f','#d58c4c',(1,12,1),.38,(1.7,.16));DESK=wood('desk','#a2683a','#c98d56',(.7,9,1),.5)
def link(o,m=None,parent=None):
    C.objects.link(o)
    if m:o.data.materials.append(m)
    if parent:o.parent=parent
    return o
def mesh(n,v,f,m,parent=None,smooth=False):
    d=bpy.data.meshes.new(n);d.from_pydata(v,[],f);d.update();o=link(bpy.data.objects.new(n,d),m,parent)
    if smooth:
        for p in d.polygons:p.use_smooth=True
    return o
def box(c,s,m,bev=.01,rot=(0,0,0),parent=None,seg=4):
    x,y,z=[k/2 for k in s];v=[(a*x,b*y,e*z) for a in(-1,1) for b in(-1,1) for e in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    o=mesh('box',v,f,m,parent);o.location=c;o.rotation_euler=rot
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;b.limit_method='NONE'
        for p in o.data.polygons:p.use_smooth=True
        o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def tube(pts,r,m,cyc=False,parent=None,smooth=False,fillet=0):
    if fillet:
        q=[]
        for i,p in enumerate(pts):
            p=Vector(p)
            if not cyc and i in(0,len(pts)-1):q.append(p);continue
            a=Vector(pts[i-1])-p;b=Vector(pts[(i+1)%len(pts)])-p;k=min(fillet,a.length*.45,b.length*.45);a=p+a.normalized()*k;b=p+b.normalized()*k
            for j in range(9):
                t=j/8;q.append(a*(1-t)**2+p*2*t*(1-t)+b*t*t)
        pts=q
    d=bpy.data.curves.new('t','CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=5;d.use_fill_caps=True
    s=d.splines.new('NURBS' if smooth else 'POLY');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_cyclic_u=cyc
    if smooth:s.order_u=4;s.use_endpoint_u=not cyc;s.resolution_u=12
    return link(bpy.data.objects.new('t',d),m,parent)
def cyl(c,r,h,m,rot=(0,0,0),parent=None,r2=None,bev=.004):
    n=48;r2=r if r2 is None else r2
    v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),-h/2) for i in range(n)]+[(r2*math.cos(2*math.pi*i/n),r2*math.sin(2*math.pi*i/n),h/2) for i in range(n)]
    f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]
    o=mesh('cyl',v,f,m,parent);o.location=c;o.rotation_euler=rot
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.angle_limit=.8
        for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
        o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def text(s,size,loc,m,ext=.05,bev=.012,rot=(math.pi/2,0,0),align='CENTER',parent=None):
    d=bpy.data.curves.new('tx','FONT');d.body=s;d.font=FONT;d.size=size;d.extrude=ext;d.bevel_depth=bev;d.bevel_resolution=3;d.align_x=align;d.space_character=.98
    o=link(bpy.data.objects.new('tx',d),m,parent);o.location=loc;o.rotation_euler=rot;return o
def empty(loc=(0,0,0),rot=(0,0,0),sc=1,parent=None):
    o=bpy.data.objects.new('e',None);C.objects.link(o);o.location=loc;o.rotation_euler=rot;o.scale=(sc,)*3
    if parent:o.parent=parent
    return o
def loft(secs,m,parent,n=28,mats=None):
    v=[];f=[]
    for x,w,zb,zt,e in secs:
        c=(zb+zt)/2;h=(zt-zb)/2
        for i in range(n):
            a=2*math.pi*i/n;ca,sa=math.cos(a),math.sin(a)
            v.append((x,w*math.copysign(abs(ca)**(2/e),ca),c+h*math.copysign(abs(sa)**(2/e),sa)))
    for k in range(len(secs)-1):
        for i in range(n):f.append((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i))
    f+=[tuple(range(n))[::-1],tuple(range((len(secs)-1)*n,len(secs)*n))]
    o=mesh('loft',v,f,m,parent,True);s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=2;return o
def foil(root,tip,m,parent,chord=(1,1),th=.12,mirror=True,vertical=False):
    # root and tip are leading-edge points; the chord runs to -x
    prof=[]
    for i in range(12):t=(1-math.cos(math.pi*i/11))/2;prof.append((t,5*th*(.2969*math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)))
    P=[(t,y) for t,y in prof]+[(t,-y*.55) for t,y in prof[-2:0:-1]]
    for s in((1,-1) if mirror else(1,)):
        v=[];n=len(P);st=[(root,chord[0],1),(tuple(root[i]+(tip[i]-root[i])*.5 for i in range(3)),chord[0]*.5+chord[1]*.5 if chord[0]!=chord[1] else chord[0],1),(tuple(root[i]+(tip[i]-root[i])*.97 for i in range(3)),chord[1],1),(tip,chord[1]*.9,.35)]
        for (x,y,z),c,k in st:
            for t,h in P:
                v.append((x-t*c,h*c*k,z) if vertical else (x-t*c,s*y,z+h*c*k))
        f=[(a*n+i,a*n+(i+1)%n,(a+1)*n+(i+1)%n,(a+1)*n+i) for a in range(3) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(3*n,4*n))]
        mesh('foil',v,f,m,parent,True)
def airplane(loc,rot,sc,stand=True):
    e=empty(loc,rot,sc)
    if stand:
        cyl((0,0,.012),.15,.024,INK,parent=e);tube([(-.02,0,.02),(-.02,0,.13),(0,0,.2)],.008,STEEL,parent=e,smooth=True)
    p=empty((0,0,.32),(0,math.radians(-7),0),1,e)
    loft([(.395,.035,-.05,.035,2.2),(.38,.058,-.078,.05,2.4),(.3,.068,-.092,.06,2.8),(.2,.074,-.1,.068,3),(.13,.078,-.102,.105,3.2),(.07,.078,-.102,.13,3.4),(-.05,.076,-.1,.13,3.4),(-.13,.066,-.085,.112,3),(-.22,.044,-.05,.072,2.6),(-.36,.024,-.008,.052,2.2),(-.47,.01,.02,.046,2)],WHITE,p)
    # stripe, windows, windscreen sit just outside the body
    for s in(1,-1):
        for x0,x1,z0,z1,sk in((.045,.115,.03,.1,.03),(-.05,.03,.03,.1,0),(-.115,-.065,.035,.092,-.02)):
            y=s*.0765 if x0>-.1 else s*.07
            q=mesh('win',[(x0,y,z0),(x1+sk*.6,y,z0),(x1-max(sk,0)*.6,y*.985,z1),(x0,y*.985,z1)],[(0,1,2,3)],GLASS,p);so=q.modifiers.new('s','SOLIDIFY');so.thickness=.006;so.offset=0;b=q.modifiers.new('b','BEVEL');b.width=.012;b.segments=4;b.affect='VERTICES' if False else 'EDGES';b.limit_method='ANGLE';b.angle_limit=1.2
        tube([(.375,s*.058,-.012),(.3,s*.07,-.012),(.15,s*.0785,-.012),(-.05,s*.077,-.008),(-.14,s*.066,.0),(-.25,s*.039,.012),(-.4,s*.02,.03)],.009,RED,parent=p,smooth=True)
    mesh('ws',[(.185,-.055,.078),(.185,.055,.078),(.105,.06,.122),(.105,-.06,.122)],[(0,1,2,3)],GLASS,p).modifiers.new('s','SOLIDIFY').thickness=.01
    foil((.115,0,.13),(.1,.56,.147),WHITE,p,(.165,.125),.13);foil((.1022,.47,.1445),(.0995,.565,.1475),RED,p,(.1345,.127),.14)
    foil((-.37,0,.035),(-.4,.19,.035),WHITE,p,(.1,.068),.1);foil((-.345,0,.03),(-.445,0,.2),RED,p,(.135,.065),.1,False,True)
    for s in(1,-1):
        tube([(.05,s*.07,-.085),(.055,s*.3,.128)],.0065,WHITE,parent=p)
        tube([(.0,s*.05,-.09),(-.005,s*.13,-.158)],.007,WHITE,parent=p)
        cyl((-.005,s*.14,-.165),.034,.022,INK,(math.pi/2,0,0),p,bev=.007);cyl((-.005,s*.14,-.165),.014,.026,STEEL,(math.pi/2,0,0),p,bev=.002)
        loft([(.05,.004,-.17,-.16,2),(.03,.016,-.176,-.138,2.4),(-.01,.017,-.178,-.126,2.4),(-.06,.004,-.166,-.148,2)],WHITE,empty((0,s*.14,0),parent=p),16)
    tube([(.29,0,-.07),(.31,0,-.16)],.007,STEEL,parent=p);cyl((.313,0,-.17),.03,.02,INK,(math.pi/2,0,0),p,bev=.006)
    loft([(.392,.034,-.042,.026,2),(.415,.028,-.036,.02,2),(.44,.012,-.02,.004,2),(.447,.003,-.011,-.005,2)],RED,p,20)
    h=empty((.418,0,-.008),(math.radians(28),0,0),1,p)
    for s in(1,-1):
        box((0,0,s*.085),(.008,.024,.15),INK,.003,(0,0,math.radians(18*s)),h);box((0,0,s*.152),(.0085,.0245,.02),YEL,.003,(0,0,math.radians(18*s)),h)
    return e
def headset(loc,rot,sc=1):
    e=empty(loc,rot,sc);R=.085
    for d in(-.008,.008):tube([(R*math.cos(math.pi*i/20),d,.08+.09*math.sin(math.pi*i/20)) for i in range(21)],.0035,STEEL,parent=e)
    tube([(R*.6*math.cos(math.pi*(i+4)/20)*1.25,0,.083+.095*math.sin(math.pi*(i+4)/20)) for i in range(13)],.012,INK,parent=e)
    for s in(1,-1):
        cyl((s*.083,0,.055),.042,.034,GREEN,(0,math.pi/2,0),e,bev=.012);cyl((s*.062,0,.055),.04,.02,INK,(0,math.pi/2,0),e,bev=.009)
    tube([(.095,-.02,.045),(.1,-.09,.02),(.05,-.135,.014),(.015,-.14,.016)],.003,STEEL,parent=e,smooth=True)
    box((.01,-.14,.017),(.03,.016,.018),INK,.007,parent=e);return e
def chair(loc,rot):
    e=empty(loc,rot);w=.2
    # cantilever: back, seat, front legs, floor runners
    tube([(-.27,-w,.86),(-.2,-w,.45),(.22,-w,.43),(.25,-w,.014),(-.24,-w,.014),(-.24,w,.014),(.25,w,.014),(.22,w,.43),(-.2,w,.45),(-.27,w,.86)],.0125,STEEL,parent=e,fillet=.07)
    box((.0,0,.468),(.44,.42,.065),RED,.028,(0,math.radians(3),0),e,6);box((-.242,0,.72),(.055,.42,.34),RED,.025,(0,math.radians(-9.5),0),e,6);return e
def table(loc,w=1.35,d=.62,h=.74):
    e=empty(loc);box((0,0,h-.022),(w,d,.044),TOP,.006,parent=e)
    for s in(1,-1):
        tube([(s*(w/2-.1),-d/2+.07,.012),(s*(w/2-.1),-d/2+.07,h-.045),(s*(w/2-.1),d/2-.07,h-.045),(s*(w/2-.1),d/2-.07,.012)],.018,INK,True,e,fillet=.03)
    tube([(-(w/2-.1),d/2-.07,.35),(w/2-.1,d/2-.07,.35)],.012,INK,parent=e);return e
def drawing(parent,k=1.0):
    """The wing and its air, in marker, on a board whose face is at y=0 looking to -y."""
    prof=[]
    for i in range(24):t=(1-math.cos(math.pi*i/23))/2;prof.append((t,.75*(.2969*math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4)))
    up=[(t,y+.1*math.sin(math.pi*t)) for t,y in prof];lo=[(t,-y*.35+.05*math.sin(math.pi*t)) for t,y in prof]
    a=math.radians(-17);R=lambda p:((p[0]-.5)*.52*math.cos(a)-p[1]*.62*math.sin(a),0,(p[0]-.5)*.52*math.sin(a)+p[1]*.62*math.cos(a))
    P=[Vector(R(p))*k for p in up+lo[::-1][1:]]
    tube(P,.0052*k,INK,True,parent)
    T=lambda pts,m:tube([(x*k,0,z*k) for x,z in pts],.0045*k,m,parent=parent,smooth=True)
    T([(-.44,.02),(-.34,.07),(-.26,.15),(-.13,.205),(.0,.2)],NAVY)
    T([(-.44,-.04),(-.3,-.02),(-.15,-.04),(.05,-.12),(.26,-.19),(.4,-.2)],NAVY)
    for x,z,s in((.09,.15,1),(.21,.085,1.05),(.33,.01,1.1)):
        T([(x+s*.052*(1-i/22)*math.cos(2.4-i*.62),z+s*.052*(1-i/22)*math.sin(2.4-i*.62)) for i in range(19)],RED)
def whiteboard(loc,rot):
    e=empty(loc,rot);w,h,z=1.12,.72,.72
    box((0,0,z),(w,.02,h),BOARD,.004,parent=e)
    tube([(-w/2,0,z-h/2),(w/2,0,z-h/2),(w/2,0,z+h/2),(-w/2,0,z+h/2)],.014,STEEL,True,e,fillet=.03)
    for s in(1,-1):
        tube([(s*(w/2+.03),0,.07),(s*(w/2+.03),0,z+.1)],.013,STEEL,parent=e);tube([(s*(w/2+.03),-.24,.07),(s*(w/2+.03),.24,.07)],.014,STEEL,parent=e)
        for q in(-.22,.22):cyl((s*(w/2+.03),q,.03),.028,.022,INK,(0,math.pi/2,0),e,bev=.006)
    box((0,-.04,z-h/2-.01),(w*.7,.07,.012),STEEL,.003,parent=e)
    for i,m in enumerate((RED,NAVY,GREEN)):cyl((-.2+i*.13,-.045,z-h/2+.006),.009,.1,m,(0,math.pi/2,0),e,bev=.003)
    drawing(empty((0,-.0135,z+.02),parent=e),1.05);return e
def paperplane(parent,sc=1):
    e=empty(parent=parent,sc=sc)
    for s in(1,-1):
        for v,f in(([(1,0,0),(0,s*.46,.1),(0,s*.035,.0)],(0,1,2)),([(1,0,0),(0,s*.035,0),(0,0,-.24)],(0,1,2)),([(.985,s*.004,.006),(.12,s*.25,.062),(.12,s*.036,.008)],(0,1,2))):
            o=mesh('pp',v,[f],PAPER,e);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.007
        for i in range(1,5):
            k=.1+.2*i*.9;x=1-k;tube([(x-.12 if False else 0,s*(.06+.085*i),0.022+.0195*i),(max(0,1-(.06+.085*i)/.46)*1.0,s*(.06+.085*i),.022+.0195*i)],.0022,LINE,parent=e)
    return e
def flat(pts,m,z,parent=None,th=.002):
    o=mesh('f',[(x,y,z) for x,y in pts],[tuple(range(len(pts)))],m,parent);s=o.modifiers.new('s','SOLIDIFY');s.thickness=th;s.offset=1;return o
def sheet(c,s,rot,m,z,parent=None,th=.0025):
    e=empty((c[0],c[1],0),(0,0,rot),parent=parent);x,y=s[0]/2,s[1]/2;flat([(-x,-y),(x,-y),(x,y),(-x,y)],m,z,e,th);return e
# ---------------------------------------------------------------- light
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=lin('#cfe6f5');
def sun(d,e,ang=.55,col='#fff0d2'):
    l=bpy.data.lights.new('sun','SUN');l.energy=e;l.angle=math.radians(ang);l.color=lin(col)[:3];o=bpy.data.objects.new('sun',l);C.objects.link(o);o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler()
D=(.62,1,-.55);GY=-5.0
def g(x,z):return(x+GY*D[0]/D[1],GY,z+GY*D[2]/D[1])
def gobo(poly,dy=0):
    v=[Vector(g(x,z))+Vector((0,dy,0)) for x,z in poly];o=mesh('gobo',v,[tuple(range(len(v)))],INK);o.visible_camera=False;o.visible_diffuse=False;o.visible_glossy=False;return o
def window(panes,x0=-6,x1=6,z0=-3,z1=6):
    """Blocks everything but one tilted window; panes are the bars across it."""
    a,b,c,d=panes['quad']  # bottom-left, bottom-right, top-right, top-left
    gobo([(-20,-20),(20,-20),(b[0],b[1]),(a[0],a[1])]);gobo([(20,-20),(20,20),(c[0],c[1]),(b[0],b[1])]);gobo([(20,20),(-20,20),(d[0],d[1]),(c[0],c[1])]);gobo([(-20,20),(-20,-20),(a[0],a[1]),(d[0],d[1])])
    for (p,q,w) in panes['bars']:
        p,q=Vector(p),Vector(q);n=(q-p).normalized();n=Vector((-n.y,n.x))*w/2;gobo([p+n,q+n,q-n,p-n])
def shadowplane(cx,cz,s,rot):
    """An airplane passing the window, seen from below."""
    pts=[(0,1),(.07,.9),(.1,.62),(.11,.42),(1.12,.3),(1.13,.13),(.11,.06),(.06,-.55),(.4,-.68),(.4,-.82),(.05,-.84),(0,-.92)]
    pts+= [(-x,y) for x,y in pts[-2:0:-1]];c,q=math.cos(rot),math.sin(rot)
    gobo([(cx+s*(x*c-y*q),cz+s*(x*q+y*c)) for x,y in pts])
def leaves(cx,cz,s,rot,n=7):
    c,q=math.cos(rot),math.sin(rot);T=lambda x,y:(cx+s*(x*c-y*q),cz+s*(x*q+y*c))
    gobo([T(-.012,0),T(.012,0),T(.006,n*.2),T(-.006,n*.2)])
    for i in range(n):
        for d in(1,-1):
            a=d*(1.0-.05*i);bx,by=0,.16+i*.2;L=.34-.025*i;P=[]
            for k in range(13):
                t=k/12*2*math.pi;u=(1-math.cos(t))/2*L;v=.075*math.sin(t)*(1-.3*u/L);P.append(T(bx+u*math.sin(a)+v*math.cos(a),by+u*math.cos(a)-v*math.sin(a)))
            gobo(P)
def camera(loc,look,width,dist,res,shift=(0,0)):
    c=bpy.data.cameras.new('c');c.sensor_fit='HORIZONTAL';c.lens=36*dist/width;c.shift_x,c.shift_y=shift;c.clip_end=100;o=bpy.data.objects.new('c',c);C.objects.link(o);o.location=loc;o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();S.camera=o
    S.render.resolution_x,S.render.resolution_y=res;S.render.resolution_percentage=int(100*scale)
def room():
    mesh('wall',[(-9,0,0),(9,0,0),(9,0,8),(-9,0,8)],[(0,1,2,3)],WALL);mesh('floor',[(-9,-9,0),(9,-9,0),(9,0,0),(-9,0,0)],[(0,1,2,3)],FLOOR);box((0,-.012,.045),(18,.024,.09),WALL,.006)
def bag(loc,rot):
    e=empty(loc,rot);box((0,0,.17),(.42,.2,.3),NAVY,.045,parent=e,seg=6);box((0,-.105,.13),(.3,.03,.17),NAVY,.014,parent=e);box((0,-.121,.18),(.3,.012,.05),YEL,.004,parent=e)
    for y in(-.05,.05):tube([(-.1,y,.3),(-.09,y*.6,.4),(.09,y*.6,.4),(.1,y,.3)],.011,INK,parent=e,fillet=.05)
def chocks(loc,rot):
    e=empty(loc,rot)
    for x in(-.11,.11):
        o=mesh('ck',[(x-.055,-.12,0),(x+.055,-.12,0),(x,-.12,.09),(x-.055,.12,0),(x+.055,.12,0),(x,.12,.09)],[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)],ORANGE,e);b=o.modifiers.new('b','BEVEL');b.width=.01;b.segments=3
    tube([(-.11,-.13,.03),(-.05,-.2,.008),(.05,-.17,.008),(.11,-.13,.03)],.006,YEL,parent=e,smooth=True)
S.render.engine='CYCLES';S.cycles.samples=samples;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.view_settings.view_transform='Standard';S.view_settings.look='None';S.cycles.max_bounces=6;S.render.threads_mode='AUTO'
S.render.image_settings.file_format='PNG';S.cycles.sample_clamp_indirect=4
bg=W.node_tree.nodes['Background'].inputs[1]
if mode in('wide','og'):
    bg.default_value=.7;sun(D,3.5);room()
    window({'quad':[(-2.05,-.6),(2.35,-1.0),(2.95,2.2),(-2.15,3.6)],'bars':[((-.72,-2),(-.66,4),.085),((1.25,-2),(1.4,4),.085),((-3,2.0),(4,.3),.07)]})
    shadowplane(2.4,1.78,.25,-.95)
    text('DualGiven',1.27,(0,-.085,1.34),WHITE,.07,.016)
    chair((-1.42,-.72,0),(0,0,math.radians(8)));table((-.22,-.75,0));airplane((-.22,-.78,.742),(0,0,math.radians(-24)),.93)
    headset((-.68,-.86,.742),(0,0,math.radians(20)),1.0);whiteboard((1.32,-.55,0),(0,0,math.radians(-9)));bag((-2.12,-.72,0),(0,0,math.radians(-6)));chocks((.62,-1.0,0),(0,0,math.radians(25)))
    camera((0,-12,1.23),(0,0,1.23),5.6,12,(2080,1170))
    if mode=='og':S.render.resolution_x,S.render.resolution_y=1200,630
elif mode=='tall':
    bg.default_value=.7;sun(D,3.5);room()
    window({'quad':[(-1.35,-.6),(1.0,-.6),(1.35,3.6),(-1.0,4.3)],'bars':[((.12,-2),(.2,5),.07),((-3,3.1),(3,1.5),.06)]})
    shadowplane(.5,3.08,.18,-.95)
    text('Dual',1.07,(-1.0,-.08,2.12),WHITE,.055,.012,align='LEFT');text('Given',1.07,(-1.0,-.08,1.28),WHITE,.055,.012,align='LEFT')
    chair((-.72,-.72,0),(0,0,math.radians(8)));table((.43,-.75,0),1.0);airplane((.49,-.78,.742),(0,0,math.radians(-24)),.84);headset((.09,-.9,.742),(0,0,math.radians(20)),.95)
    camera((0,-12,1.56),(0,0,1.56),2.2,12,(900,1488))
elif mode=='end':
    bg.default_value=.7;sun(D,3.5);room()
    window({'quad':[(-.3,-.6),(2.6,-1.2),(3.2,1.7),(.05,2.9)],'bars':[((.95,-2),(1.05,4),.075),((-3,1.75),(4,.2),.06)]})
    shadowplane(1.45,1.36,.23,-.95)
    chair((1.72,-.75,0),(0,0,math.radians(172)));table((.62,-.72,0),1.15);airplane((.7,-.74,.742),(0,0,math.radians(-24)),.84);headset((.22,-.88,.742),(0,0,math.radians(20)))
    chocks((-.28,-.95,0),(0,0,math.radians(20)))
    camera((0,-12,.75),(0,0,.75),4.4,12,(2080,900))
elif mode in('desk','d0','d1','d2','d3'):
    bg.default_value=.7;sun((.45,.35,-.8),2.7,1.2)
    flat([(-6,-3),(6,-3),(6,3),(-6,3)],DESK,-.002)
    X=[-1.5,-.5,.5,1.5]
    # 1 the claim, on a card with a paper airplane on it
    e=sheet((X[0]-.02,-.02),(.62,.42),math.radians(-5),PAPER,0)
    for i in range(5):tube([(-.28,.1-.066*i,.004),(.28,.1-.066*i,.004)],.0012,LINE,parent=e)
    text('I can’t stall if',.066,(-.27,.103,.004),INK,.0004,0,(0,0,0),'LEFT',e);text('I keep my speed up.',.066,(-.27,-.029,.004),INK,.0004,0,(0,0,0),'LEFT',e)
    p=empty((X[0]+.02,.13,.1),(math.radians(-6),math.radians(-4),math.radians(28)));paperplane(p,.36)
    # 2 small whiteboard with the wing
    e=empty((X[1],.0,0),(0,0,math.radians(4)));box((0,0,.012),(.74,.5,.024),BOARD,.01,parent=e);tube([(-.37,-.25,.016),(.37,-.25,.016),(.37,.25,.016),(-.37,.25,.016)],.012,STEEL,True,e,fillet=.03)
    q=empty((0,.02,.026),(-math.pi/2,0,0),parent=e);drawing(q,.72);cyl((.26,-.2,.045),.015,.17,RED,(0,math.pi/2,math.radians(24)),e,bev=.005);cyl((.335,-.167,.045),.0165,.05,INK,(0,math.pi/2,math.radians(24)),e,bev=.004)
    # 3 headset
    h=empty((X[2],-.09,.045),(math.radians(-90),0,math.radians(-14)));k=headset((0,0,0),(0,0,0),1.95);k.parent=h
    # 4 report
    sheet((X[3]+.03,.0),(.44,.58),math.radians(-7),PAPER,0);e=sheet((X[3],.0),(.44,.58),math.radians(3),PAPER,.004)
    def bar(x,y,w,hh,m):o=empty((x,y,0),parent=e);flat([(0,0),(w,0),(w,hh),(0,hh)],m,.0068,o,.0004)
    bar(-.17,.2,.2,.032,INK);
    for i,ok in enumerate((1,1,0,1)):
        y=.1-.09*i;bar(-.17,y,.2-.02*(i%2),.012,GREY);bar(-.17,y-.026,.13+.02*i,.012,LINE);c=(.14,y-.005)
        if ok:tube([(c[0]-.026,c[1],.009),(c[0]-.006,c[1]-.02,.009),(c[0]+.03,c[1]+.026,.009)],.0052,GREEN,parent=e)
        else:
            for s in(1,-1):tube([(c[0]-.022,c[1]-.022*s,.009),(c[0]+.022,c[1]+.022*s,.009)],.0052,RED,parent=e)
    if mode=='desk':camera((0,0,12),(0,0,0),4.0,12,(2600,650))
    else:camera((X[int(mode[1])],0,12),(X[int(mode[1])],0,0),.98,12,(640,480))
    S.camera.rotation_euler=(0,0,0)
elif mode=='plane':
    bg.default_value=.6;sun((.7,.6,-.45),1.9);S.render.film_transparent=True
    p=empty();r=math.radians;p.rotation_euler=(Matrix.Rotation(r(-14),3,'Y')@Matrix.Rotation(r(52),3,'X')@Matrix.Rotation(r(205),3,'Z')).to_euler();e=paperplane(p,1);e.location=(-.45,0,.05)
    camera((-.02,-12,.12),(-.02,0,.12),1.3,12,(700,560))
elif mode=='icon':
    bg.default_value=.7;sun(D,3.0);mesh('w',[(-9,.5,-9),(9,.5,-9),(9,.5,9),(-9,.5,9)],[(0,1,2,3)],WALL)
    p=empty();r=math.radians;p.rotation_euler=(Matrix.Rotation(r(-14),3,'Y')@Matrix.Rotation(r(52),3,'X')@Matrix.Rotation(r(205),3,'Z')).to_euler();e=paperplane(p,1);e.location=(-.45,0,.05);camera((0,-12,0),(0,0,0),1.2,12,(512,512))
S.render.filepath=os.path.abspath(out);bpy.ops.render.render(write_still=True)
