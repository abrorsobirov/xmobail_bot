# Large pictures of the phones

`public/site/shots/*.webp` are path-traced from the same phones that turn on the page (`lib/phone3d.ts`), so no manufacturer's photo or 3D file is involved.

1. `node scripts/shots/export.mjs iphone-18-pro galaxy-s26-ultra` writes the `.glb` files.
2. With Blender's Python module (`pip install bpy`), about a minute each on 4 cores:

   ```
   python scripts/shots/shot.py f=iphone-18-pro.glb c=66242f solid=1 v=h w=2000 h=1150 s=72 o=$PWD/opening.png
   python scripts/shots/shot.py f=iphone-18-pro.glb c=66242f solid=1 v=a w=2000 h=1200 s=80 o=$PWD/apple-camera.png
   python scripts/shots/shot.py f=galaxy-s26-ultra.glb c=6d6a92 v=b w=2000 h=1200 s=80 o=$PWD/samsung-camera.png
   python scripts/shots/shot.py f=iphone-18-pro.glb c=66242f solid=1 v=p pair=5.4 w=1500 h=1200 s=64 o=$PWD/apple-pair.png
   python scripts/shots/shot.py f=galaxy-s26-ultra.glb c=6d6a92 v=p pair=5.8 w=1500 h=1200 s=64 o=$PWD/samsung-pair.png
   ```
3. Crop to 1700x1000 (opening), 1800x1200 (camera) or 1080x1120 (pair) and save as webp.

Pictures on the phones' screens (`public/site/3d`): `glow` is drawn by `glow.py`; `earth` is rendered from the NASA-derived Earth textures in the three.js examples.
