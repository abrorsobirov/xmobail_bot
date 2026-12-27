import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from common import *
from math import *
from mathutils import Matrix
a=dict(x.split('=') for x in sys.argv[1:])
W,H=int(a.get('w',1400)),int(a.get('h',900));sc=reset(W,H,int(a.get('s',96)),2)
sc.render.threads_mode='FIXED';sc.render.threads=int(a.get('t',4))
bpy.ops.import_scene.gltf(filepath=a['f'])
if a.get('pair'):
    one=[o for o in sc.objects if o.type!='CAMERA'];top_=[o for o in one if o.parent is None]
    bpy.ops.import_scene.gltf(filepath=a['f']);two=[o for o in sc.objects if o not in one and o.type!='CAMERA' and o.parent is None]
    dx=float(a['pair'])
    for o in top_:o.matrix_world=Matrix.Translation((-dx/2,.9,0))@Matrix.Rotation(pi,4,'Z')@o.matrix_world
    for o in two:o.matrix_world=Matrix.Translation((dx/2,-.9,0))@o.matrix_world
sc.view_settings.view_transform='AgX' if a.get('agx') else 'Standard'
hexc=a['c'];solid=a.get('solid')=='1'
lin=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)
base=[lin(int(hexc[i:i+2],16)/255) for i in (0,2,4)]
mix=lambda c,t,k:tuple(c[i]*(1-k)+t*k for i in range(3))+(1,)
def grain(m,scale,rough,amt,bump):
    n=m.node_tree;b=[x for x in n.nodes if x.type=='BSDF_PRINCIPLED'][0];t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=3
    tc=n.nodes.new('ShaderNodeTexCoord');n.links.new(tc.outputs['Object'],t.inputs['Vector'])
    r=n.nodes.new('ShaderNodeMapRange');r.inputs[3].default_value=rough-amt;r.inputs[4].default_value=rough+amt;n.links.new(t.outputs[0],r.inputs[0]);n.links.new(r.outputs[0],b.inputs['Roughness'])
    u=n.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.004;n.links.new(t.outputs[0],u.inputs['Height']);n.links.new(u.outputs[0],b.inputs['Normal']);return m
M={}
if solid:
    M['frame']=M['back']=grain(mat(Base_Color=mix(base,.5,.05),Metallic=.9),55,.4,.05,.12);M['island']=grain(mat(Base_Color=mix(base,.5,.03),Metallic=.85),55,.43,.05,.12)
    M['panel']=M['island'];M['metal']=mat(Base_Color=mix(base,.6,.10),Metallic=1.,Roughness=.2)
else:
    M['frame']=grain(mat(Base_Color=mix(base,.75,.3),Metallic=1.),60,.26,.04,.05);M['back']=grain(mat(Base_Color=mix(base,0,.1),Metallic=.15,Specular_IOR_Level=.5),70,.42,.05,.1)
    M['island']=mat(Base_Color=mix(base,0,.15),Metallic=.2,Roughness=.25,Coat_Weight=.6,Coat_Roughness=.08);M['metal']=mat(Base_Color=mix(base,.75,.45),Metallic=1.,Roughness=.16)
M['barrel']=grain(mat(Base_Color=(.006,.006,.007,1),Metallic=.1,Specular_IOR_Level=.6),80,.36,.05,.03)
# Every lens has its own coating: blue, green, violet.
def element(c,film):
    m=mat(Base_Color=c,Roughness=.03,Specular_IOR_Level=1.,Coat_Weight=1.,Coat_Roughness=.01,Emission_Color=c,Emission_Strength=.12)
    for k in [x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs:
        if k.name=='Thin Film Thickness':k.default_value=film
        if k.name=='Thin Film IOR':k.default_value=1.8
    return m
EL=[element((.010,.012,.040,1),420),element((.006,.020,.018,1),510),element((.018,.008,.034,1),340)];seen=[]
M['glass']=mat(Base_Color=(.001,.001,.0012,1),Roughness=.06,Coat_Weight=1.);M['black']=mat(Base_Color=(.001,.001,.001,1),Roughness=.3)
M['line']=mat(Base_Color=mix(base,.12,.35),Metallic=0.,Roughness=.5)
# cover glass: clear, with its reflections
g=bpy.data.materials.new('cg');g.use_nodes=True;n=g.node_tree;n.nodes.clear();o=n.nodes.new('ShaderNodeOutputMaterial');mx=n.nodes.new('ShaderNodeMixShader');fr=n.nodes.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.35;tr=n.nodes.new('ShaderNodeBsdfTransparent');gl=n.nodes.new('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=.015
n.links.new(fr.outputs[0],mx.inputs[0]);n.links.new(tr.outputs[0],mx.inputs[1]);n.links.new(gl.outputs[0],mx.inputs[2]);n.links.new(mx.outputs[0],o.inputs[0]);M['shine']=g
for ob in list(sc.objects):
    if ob.type!='MESH':continue
    nm=ob.data.materials[0].name.split('.')[0] if ob.data.materials else ''
    if nm=='shade' or (nm=='flash'):
        if nm=='shade':bpy.data.objects.remove(ob);continue
    if nm=='element':
        at=tuple(round(q,1) for q in (sum((ob.matrix_world@Vector(c) for c in ob.bound_box),Vector())/8).xz)
        n_=next((i for i,q in enumerate(seen) if abs(q[0]-at[0])+abs(q[1]-at[1])<.3),None)
        if n_ is None:seen.append(at);n_=len(seen)-1
        ob.data.materials[0]=EL[n_%3];continue
    if nm in M:ob.data.materials[0]=M[nm]
    elif nm in('screen','coverScreen','ui','flash'):
        mt=ob.data.materials[0]
        img=[x for x in mt.node_tree.nodes if x.type=='TEX_IMAGE']
        if img:
            nt=mt.node_tree;out_=[x for x in nt.nodes if x.type=='OUTPUT_MATERIAL'][0];e=nt.nodes.new('ShaderNodeEmission');e.inputs[1].default_value=float(a.get('scr',1)) if nm!='flash' else .5;nt.links.new(img[0].outputs[0],e.inputs[0])
            if nm=='ui':
                t_=nt.nodes.new('ShaderNodeBsdfTransparent');mm=nt.nodes.new('ShaderNodeMixShader');nt.links.new(img[0].outputs[1],mm.inputs[0]);nt.links.new(t_.outputs[0],mm.inputs[1]);nt.links.new(e.outputs[0],mm.inputs[2]);nt.links.new(mm.outputs[0],out_.inputs[0])
            elif nm=='flash':
                p=mat(Roughness=.35,Specular_IOR_Level=.8,Coat_Weight=1.);pn=p.node_tree;pb=[x for x in pn.nodes if x.type=='BSDF_PRINCIPLED'][0];ti=pn.nodes.new('ShaderNodeTexImage');ti.image=img[0].image;pn.links.new(ti.outputs[0],pb.inputs['Base Color']);ob.data.materials[0]=p
            else:nt.links.new(e.outputs[0],out_.inputs[0])
sc.cycles.transparent_max_bounces=16
# glTF: three's (x,y,z) becomes Blender's (x,-z,y); the back faces +y
P=lambda x,y,z:(x,-z,y)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'top.py')).read())
out(a['o'])
