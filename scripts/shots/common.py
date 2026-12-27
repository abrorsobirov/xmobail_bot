import bpy,math,sys
from mathutils import Vector
def reset(w,h,s,ortho,alpha=False):
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=s;sc.cycles.use_denoising=True
    sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.film_transparent=alpha;sc.view_settings.view_transform='Standard'
    sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;b=[n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'];
    if b:b[0].inputs[0].default_value=(0,0,0,1)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=ortho;o=bpy.data.objects.new('c',c);o.location=(0,0,30);c.clip_end=200;sc.collection.objects.link(o);sc.camera=o;return sc
def area(loc,size,p,target=(0,0,0),sy=None,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.energy=p;l.color=col;l.shape='RECTANGLE';l.size=size;l.size_y=sy or size;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
def mat(**k):
    m=bpy.data.materials.new('m');m.use_nodes=True;b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
    for a,v in k.items():
        a=a.replace('_',' ')
        if a in b.inputs:b.inputs[a].default_value=v
        else:print('no',a,[i.name for i in b.inputs])
    return m
def grid(f,nu,nv,m):
    v=[];q=[]
    for i in range(nu):
        for j in range(nv):v.append(f(i/(nu-1),j/(nv-1)))
    for i in range(nu-1):
        for j in range(nv-1):q.append((i*nv+j,(i+1)*nv+j,(i+1)*nv+j+1,i*nv+j+1))
    me=bpy.data.meshes.new('g');me.from_pydata(v,[],q);me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    o=bpy.data.objects.new('g',me);bpy.context.scene.collection.objects.link(o);return o
def out(p):
    bpy.context.scene.render.filepath=p;bpy.ops.render.render(write_still=True)
