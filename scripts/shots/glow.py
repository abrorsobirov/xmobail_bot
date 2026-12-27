import numpy as np
from PIL import Image
W,H=640,1360;y,x=np.mgrid[0:H,0:W].astype(np.float32);u=x/W;v=y/H
img=np.full((H,W),.1,np.float32)+.10*(1-v)
# sheets of lit glass, back to front; each is bright along its upper edge and falls into shadow
S=[(.02,.10,1.0,.3),(.15,.12,.85,1.5),(.30,.13,.9,2.6),(.45,.12,.8,3.7),(.60,.13,.9,4.9),(.75,.11,.8,6.1),(.90,.10,.9,7.2)]
for y0,a,f,p in S:
    e=y0+a*np.sin(u*3.1*f+p)+.05*np.sin(u*6.2*f+p*1.7)-.16*(u-.5)
    g=np.gradient(e,axis=1)*W/ (H/W)/H*W*2.1
    d=(v-e)*H/np.sqrt(1+(np.gradient(e,axis=1)*H)**2)
    side=.55+.45*np.sin(u*2.6+p*1.3)
    lit=.06+.62*side*np.exp(-np.maximum(d,0)/9)+.46*side*np.exp(-np.maximum(d,0)/85)+.16*np.exp(-np.maximum(d,0)/260)
    m=np.clip(d+.5,0,1)
    sh=1-.55*np.exp(-np.maximum(-d,0)/38)
    img=img*sh*(1-m)+lit*m
r=np.random.default_rng(3);img+=r.normal(0,.011,img.shape)
Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).convert('RGB').save('glow.png')
