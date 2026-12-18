# Corner 24 first-person shoppers

shopper.png and denim.png are the original character references. angles.png is a transparent, generated atlas with five views per character. The first-person renderer mirrors the oblique views for eight directions and attaches them to the animated neck. Append `?heads=mesh` to the game URL to compare with the original mesh heads. The mesh is also the loading fallback. The GLBs are textured, unrigged TripoSR reconstructions. The game loads their geometry from cast.js and every image from the quality-85 WebP files beside it, so first person needs a web server (GitHub Pages, or `python -m http.server` locally). The PNGs are the lossless masters and are not loaded. The runtime skeleton, skin weights, and reference projection live in actor.js. The game applies a quarter turn to the denim mesh to correct the orientation estimated from its feet.

The first-person cast includes six shopper identities (angles.png and locals.png), two staff and two sidewalk smokers (regulars.png). The stroller handler uses the original male face. Each new atlas has four rows and five angles per row. Frame bounds and neck anchors in actor.js are specific to those sheets. Body profiles reshape two base meshes. Actor materials and shaped geometry are shared across repeated appearances.

Run `python promo/check_cast.py` on Windows to capture front, side and back views and the desktop and mobile interface using local Edge. The lineups are staged for inspection. The checkout and sidewalk shots use the actual workstation and smoking locations.

The runtime uses skeletal motion at every viewing distance. Foot contacts are phased by distance travelled, with a heel-to-toe pivot and a two-bone knee solve. The previous walk sheets are excluded from the offline bundle.

grasp.png and point.png are the transparent references for the first-person relief meshes. Their coordinates are fitted to these specific poses. The finger joints in the procedural fallback are used until the textures are ready.

packages.png and noodles.png supply the shared artwork used by store-surfaces.js, the handheld item renderer and the hot water station. Run `python models/pack.py` after changing the PNG files to rebuild cast.js and the WebP files. The atlas lookups use the order of items in CATS.

The reference walk and idle curves in motion.js are derived from the Quaternius Universal Animation Library and the Universal Base Characters skeleton (CC0), using the copies on this machine. The exporter reads only the skeleton and the two motion clips. No castle character portraits are used.

To rebuild from the project root with the existing local installation, run these commands in PowerShell.

```powershell
$env:HF_HOME = 'D:\castle-3d\hf-cache'
$env:HF_HUB_OFFLINE = '1'
D:\castle-3d\venv\Scripts\python.exe -B D:\castle-3d\portrait_to_glb.py models shopper=models\shopper.png denim=models\denim.png
python models/pack.py
node models/motion.cjs D:/castle-3d/game/castle/
```

Check new reconstructions in the browser before shipping. The skeleton and projection coordinates are fitted to these particular references. Run the following tests individually from the project root.

- `node promo/check_gait.cjs` checks foot contact drift for both skeletons at a steady walking speed.
- `python promo/check_faces.py` captures both runtime heads at seven close-up angles.
- `python promo/check_grip.py` checks the stroller pose outside the store.
- `python promo/check_pair.py` captures both figures at four angles.
- `python promo/check_distance.py` records a pavement crossing with both shoppers.
- `python promo/check_pickup.py` records a walk, item inspection, drag and basket addition, then checks for shader errors and inventory changes.
- `python promo/check_stride.py` produces the in-engine walk preview.
- `python promo/verify_food.py` exercises first-person navigation and hot food selection.
- `python promo/verify_ui.py` checks pedestrian spacing and checkout.

