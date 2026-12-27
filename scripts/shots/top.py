# Cameras and lights. Coordinates are those of lib/phone3d.ts: the screen faces +z, the back -z, one unit is 10 mm.
def cam(pos,tar,lens,fs=None,up=(0,1,0)):
    c=sc.camera;c.data.type='PERSP';c.data.lens=lens;p,t,u=Vector(P(*pos)),Vector(P(*tar)),Vector(P(*up));f=(t-p).normalized();r=f.cross(u).normalized();w=r.cross(f)
    c.location=p;c.rotation_euler=Matrix((r,w,-f)).transposed().to_euler();c.data.clip_start=.1
    if fs:c.data.dof.use_dof=True;c.data.dof.focus_distance=(t-p).length;c.data.dof.aperture_fstop=fs
def L(pos,sx,sy,p,tar=(0,5,0),col=(1,1,1)):area(P(*pos),sx,p,P(*tar),sy,col)
v=a.get('v','a')
if v=='a': # the camera block from above
    cam((0,16.5,-17),(0,4.3,-.4),62,.7)
    L((0,16,3),16,1.8,1900);L((-13,8,-3),2,14,1000);L((13,8,-3),2,14,1000);L((0,17,-10),5,2.5,650);L((-9,8,-15),5,4,420);L((3,3,-16),3,6,220,col=(.8,.86,1))
    L((-5,-6,-18),7,6,130,(0,4,0))
if v=='b': # the cameras from the side
    cam((13,9.4,-15.5),(-.1,5.5,-.4),60,.7)
    L((2,17,2),14,1.6,1200);L((14,7,1),1.6,16,1000);L((-13,7,-5),1.6,14,600);L((-2,13,-13),3,4,560);L((8,12,-14),3,3,220)
    L((14,9,15),5,11,2600,(3.8,4,0));L((-11,3.5,-17),6,9,190,(0,5,0),(.93,.95,1))
if v=='p': # front and back side by side
    cam((0,0,46),(0,0,0),72);T=(0,0,0)
    L((0,16,2),26,2.2,2600,T);L((-17,1,3),2,22,1700,T);L((17,1,3),2,22,1700,T);L((-10,17,13),7,3,2100,(-3,3,0));L((-15,-4,16),4,12,260,(-3,0,0),(.85,.9,1));L((0,-16,3),24,1.5,500,T)
if v=='h': # lying in front of the shop's X, in polished metal
    U_=(0,0,-1);cam((40,0,-11.5),(-1,0,.1),64,None,U_)
    k=12.5/312;polys=[[(325,210),(460,210),(583,362),(450,522),(325,522),(447,366)],[(568,210),(707,210),(585,358),(519,272)],[(585,372),(705,522),(580,522),(521,450)]]
    chrome=mat(Base_Color=(.86,.88,.92,1),Metallic=1.,Roughness=.13)
    for q in polys:
        n=len(q);vs=[P(x,-(px-516)*k,(py-366)*k+3.1) for x in(-9.2,-7.4) for px,py in q]
        fs_=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
        me=bpy.data.meshes.new('x');me.from_pydata(vs,[],fs_);me.materials.append(chrome);o=bpy.data.objects.new('x',me);sc.collection.objects.link(o)
        import bmesh;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
        b_=o.modifiers.new('b','BEVEL');b_.width=.42;b_.segments=10;b_.limit_method='ANGLE';b_.harden_normals=True
        for f in me.polygons:f.use_smooth=True
    # A painted card behind the camera gives the metal its bands of warm and blue light.
    def card(c,w,h,stops,strength,rot=0):
        m=bpy.data.materials.new('card');m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');g=t.nodes.new('ShaderNodeValToRGB');tc=t.nodes.new('ShaderNodeTexCoord');mp=t.nodes.new('ShaderNodeMapping');s=t.nodes.new('ShaderNodeSeparateXYZ')
        mp.inputs['Rotation'].default_value=(0,0,rot);mp.inputs['Location'].default_value=(.5,.5,0)
        while len(g.color_ramp.elements)<len(stops):g.color_ramp.elements.new(.5)
        for el_,(at,cc) in zip(g.color_ramp.elements,stops):el_.position=at;el_.color=(*cc,1)
        g.color_ramp.interpolation='EASE'
        t.links.new(tc.outputs['Object'],mp.inputs[0]);t.links.new(mp.outputs[0],s.inputs[0]);t.links.new(s.outputs[0],g.inputs[0]);t.links.new(g.outputs[0],e.inputs[0]);e.inputs[1].default_value=strength;t.links.new(e.outputs[0],o.inputs[0])
        me=bpy.data.meshes.new('c');me.from_pydata([(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0)],[],[(0,1,2,3)]);me.materials.append(m);o=bpy.data.objects.new('c',me);sc.collection.objects.link(o)
        p=Vector(P(*c));o.location=p;o.scale=(w,h,1);f=(Vector(P(-8,0,0))-p).normalized();up=Vector(P(*U_));r=f.cross(up).normalized();o.rotation_euler=Matrix((r,r.cross(f),-f)).transposed().to_euler();o.visible_camera=False
    K=(0,0,0)
    card((46,0,14),60,34,[(.0,(.02,.03,.05)),(.16,(.55,.68,.95)),(.27,(1,1,1)),(.36,(.08,.1,.14)),(.47,(.02,.02,.03)),(.56,(1,.62,.36)),(.64,(1,.95,.88)),(.74,(.12,.13,.17)),(.86,(.7,.8,1)),(1,(.05,.06,.1))],1.0,.5)
    L((2,0,-20),16,3,2300,K);L((16,2,-15),14,3,1500,K);L((20,0,6),20,2,900,K);L((4,14,-4),3,8,800,K);L((4,-14,-4),3,8,800,K);L((-7,0,-15),20,2,500,(-8,0,0))
