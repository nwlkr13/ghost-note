# 3D models

The gallery card shows a still from `src/assets/previews/`. Those PNGs are renders of this same generator. Opening a card mounts one WebGL canvas (`src/components/KitViewer.jsx`), loaded with a dynamic import so the gallery does not pull three.js until then. Fifteen canvases are never mounted together. If WebGL is missing, or the viewer throws, the card keeps the isometric SVG. If that SVG is missing, the vinyl record is the last fallback.

`?shot=<id>` renders that kit full-frame for stills. `&spin=1` turns the orbit control.

## What drives the mesh

`src/data/builds.js` is attached to each catalog entry as `kit.build`. `src/three/kitFactory.js` builds the scene from that object: one shell, hoop, lug, head, and badge routine, configured per piece. It is not a set of one-off meshes.

Units are inches. A 14×22 bass is 14 inches deep and 22 inches in diameter, matching the catalog.

| Id | What the model uses |
| --- | --- |
| 1 Ludwig Super Classic | 14×22 bass, 9×13 rack, 16×16 floor. No snare and no 12-inch tom. Imperial lugs (10 / 6 / 8). Triple-flange toms, wood bass hoops with claws. Oyster black pearl. Coated heads. Keystone badge, blank. Post mount. |
| 2 Gretsch Progressive Jazz | 14×20, 8×12, 14×14. Separate-tension streamlined lugs. Flanged metal hoops, not die-cast. Nickel. Copper Mist. Calfskin. Round badge, blank, on the shell. Rail mount. |
| 3 Pearl Free-Floating Piccolo | 3.5×14. Steel shell with no lugs through it. Die-cast chassis, posts, and die-cast hoops. Coated head. No badge. |
| 4 DW Collector's Series | One deep layout: 18×22, 10×12, 12×14, 16×16. Turret lugs. Triple-flange. Dark FinishPly. The model does not claim Black Galaxy. Oval badge, blank. |
| 5 Sonor Phonic | 14×22, 8×12, 9×13, 14×14, 16×16. Long Phonic lugs. Red mahogany. Oblong badge, blank. |
| 6 Tama Superstar | Representative sizes, because a 1976 price list was not found: 14×22, 8×12, 9×13, 16×16. Clear birch lacquer, not a claimed cherry sunburst. Cast lugs. The viewer labels these sizes representative. |
| 7 A Zildjian | Cymbals only. Representative set from the catalog: 14-inch hats, 17-inch crash, 20-inch ride. No letter, stamp, or "A". |
| 8 Yamaha 9000 | 14×20, 8×12, 9×13, 16×16. Individual mini lugs. Wood bass hoops. Real-wood birch. Not a Recording Custom and not the long lug. |
| 9 Mapex Armory | Studioease short pack: 18×22, 7×10, 8×12, 12×14, 14×16, and a 5.5×14 steel snare. Tube lugs. Rounded outer edge. Rainforest burst. The SVG still shows the older four-piece drawing. The 3D model follows this pack. |
| 10 Noble & Cooley Horizon | A current documented example, not a recovered 1980s invoice: 16×22, 9×12, 16×16. Chrome cast lugs. Maple and mahogany gloss. Hex badge, blank. The viewer labels the sizes representative. |
| 11 Brady Jarrah Ply | 6.5×14. Ten brass tube lugs. Chrome triple-flange hoops. Natural jarrah. Oblong badge, blank. |
| 12 Craviotto | One 6.5×14 solid-maple snare, not three drums. Chrome-plated brass tube lugs drawn as chrome hardware. Satin maple. Reinforcing rings. No badge. |
| 13 Rogers Dyna-Sonic | 5×14 chrome-over-brass. Bread-and-butter lugs for the 1961 entry, not the later beavertail. Ten lugs. Floating snare frame under the drum. Oval badge, blank. |
| 14 Leedy Broadway Standard | 5×14 nickel-over-brass. Eight separate-tension tube lugs. Extended-flange hoops. Center bead. Calfskin. Oval badge, blank. |
| 15 Slingerland Radio King | 5.5×14 one-piece maple with reinforcing rings. Eight streamline lugs. Nickel double-flange hoops. Calfskin. Three-point strainer. Cloud badge, blank. |

Cymbals on a drum kit (14-inch hats, 18-inch crash, 20-inch ride, or hats and a ride on the jazz kits) are era hardware so the kit reads as a kit. They are not a claimed cymbal invoice. The Zildjian entry is the exception: those three diameters are the catalog's representative set.

Badges are blank metal shapes. There is no logo, wordmark, script, or badge artwork.

Hardware is built in `src/three/hardware.js` from original extrusions, lathes, and merged parts. Each lug style has its own silhouette: Imperial (long plate and center boss), Phonic (long plate and ridge), Gretsch streamlined teardrop (separate tension, top and bottom), Rogers bread-and-butter oval, Radio King cigar tube, round and diamond and Brady tubes, DW turret, Yamaha mini lug, and a cast lug with a center block. The 1957 Gretsch keeps flanged hoops. Die-cast Gretsch hoops are a later design and are not used on this entry. Ludwig here is the Imperial lug, not a tube lug. Tube lugs are the Leedy, Mapex, Brady, and Craviotto entries.

Hoops are lathed triple-flange, double-flange, extended-flange, die-cast, or wood profiles. Tension rods carry hex nuts and washers. Wood bass hoops get claw hooks. Strainers are a throw-off, a three-point plate, or the Dyna-Sonic floating frame. Bass drums get a footboard and beater, and spurs. Tom mounts are a post, a rail, or an arm with a joint.

## Materials and light

Wood shells use Poly Haven's Fine Grained Wood (1k color, normal, and roughness), lifted so the species color can show through, then tinted for birch, maple, jarrah, and mahogany. Oyster black pearl, Copper Mist, rainforest burst, and dark FinishPly are original procedural maps with generated normal and roughness maps, plus clearcoat on the lacquered finishes.

Cymbals are a bell, bow, and sagging edge. A generated normal map supplies hammer dents and lathe rings. Kits through the 1970s, and the 1929 Zildjian set, use a traditional bronze. DW, Mapex, and the Horizon example use a brighter brilliant bronze. There is no stamp and no lettering.

The viewer uses ACES filmic tone mapping, a soft shadow map, contact shadows, and a CC0 HDRI loaded with the viewer (not with the gallery script). The page background stays `#0a0a0a`.

## Licenses

- Shells, lugs, hoops, hardware, cymbal meshes, and the procedural finish maps are original geometry and original pixel work, written for Ghost Note. No commercial 3D model is included or traced. No photograph was traced.
- `three` (MIT), `@react-three/fiber` (MIT), and `@react-three/drei` (MIT). https://github.com/mrdoob/three.js/blob/master/LICENSE
- Environment: Poly Haven `studio_small_03`, 1k HDR, by Greg Zaal. CC0. https://polyhaven.com/a/studio_small_03 — license https://polyhaven.com/license
- Wood: Poly Haven `fine_grained_wood`, 1k JPG color, GL normal, and roughness, by Rob Tuytel. CC0. https://polyhaven.com/a/fine_grained_wood
- The HDRI and the wood maps are fetched when the viewer chunk loads. They are not in the gallery script. The 1k HDR is the smallest size Poly Haven publishes for that file (about 1.7 MB). The three wood JPEGs together are about 0.7 MB.

## Where the realism falls short

- The parts are still modeled, not scanned. A claw is a hook of three plates. A bread-and-butter lug is a beveled oval. A pedal is a footboard, a rod, and a round beater, without a chain or a cam.
- Tama and the Horizon share one cast-lug mesh. Their real castings are not the same part.
- The Dyna-Sonic floating frame and its wires sit under the drum. From the default camera the shell hides most of that frame.
- A snare stand is a tripod and a pole. It does not yet have a three-arm basket.
- One wood photograph is tinted for every wooden shell, so birch and jarrah share a pore pattern. Oyster, Copper Mist, rainforest, and FinishPly are still drawn, not photographed wraps.
- Cymbal hammering is a generated normal map. The dents do not match a particular cymbal's hammer pattern.
- The HDRI is a small studio. Chrome reflects that room, not a shop.
- Ten lugs on the 1961 Dyna-Sonic, and eight posts on the Free-Floating chassis, are the usual counts. The year-specific count was not pinned.
- Tama diameters, the Horizon diameters, and the cymbals on a drum kit are representative, as the catalog already says.
- One canvas, a 1024 shadow map, and a device-pixel cap of 1.5 keep the open card light. That also caps how sharp the chrome can look.
