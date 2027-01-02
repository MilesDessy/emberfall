# Making the game's pictures

Every picture in the game — heroes, foes, gems, backgrounds, maps, effects, interface pieces, the logo, the app icon — is painted by an image model from a written description, then cut and sized by one script. Nothing is drawn by hand and nothing is edited after it is painted. This page is the whole process, written so that you (a person, or an AI agent working for one) can add a picture that belongs with the others.

```
tools/art/art.json      what to paint: one shared style, a recipe per kind, a description and a seed per picture
tools/art/generate.py   paint -> cut out -> size -> art/<id>.<format>
tools/art/gallery.html  every picture at the size and in the setting the game shows it
tools/art/out/          full-size paintings and candidates (not committed)
art/                    what the game loads (committed)
```

## The style, and why it holds together

One sentence, `style` in `art.json`, ends the prompt of every character, background and map:

> Dark fantasy collectible card game illustration, richly hand-painted digital oil painting, visible confident brushwork, dramatic cinematic rim lighting, deep shadows, glowing magical highlights, intricate ornate detail, saturated jewel colours, epic heroic mood, masterpiece quality, sharp focus

Consistency comes from never varying it. A new picture gets a new *description*, never a new style. If the whole game should look different one day, change that one sentence and repaint everything.

Each **kind** adds the framing that its place in the game needs:

| Kind | Painted as | Saved as | Where the game shows it |
|---|---|---|---|
| `hero` | head and shoulders, three-quarter view, face centred, a background in the hero's element | 400×400 WebP, opaque | in a round frame, 44 to 130 px |
| `foe` | whole body on a plain dark studio background | 640×640 WebP, cut out, standing on the bottom edge | on the battle stage, on the map, on the pre-battle card |
| `gem` | one loose stone, front view, on the studio background | 256×256 WebP, cut out | a board cell, 30 to 66 px |
| `powerGem` | the gem's own painting, painted over with a Roman numeral of silver set into it and four claws holding it | 256×256 WebP, cut out, framed as the gem | a power gem, one picture to a gem and tier |
| `rootedGem` | the gem's own painting, painted over with a thorny vine wound around it | 308×308 WebP, cut out, a fifth wider than the gem's frame so that the stone stays the same size | a rooted gem, in place of the plain one |
| `background` | wide landscape, empty dark ground across the bottom third | 1200×660 WebP | behind the foes in a battle |
| `map` | tall landscape with a road winding up to the chapter's landmark | 720×1260 WebP | behind the path on the map screen |
| `effect` | a glowing effect on pure black | 320×320 WebP, opaque | blended onto the stage with `mix-blend-mode: screen`, which makes the black vanish |
| `overlay192` | what covers a whole gem, edge to edge, on pure black | 192×192 WebP, opaque | over a frozen gem, blended with `screen` like an effect |
| `texture`, `ornament…`, `wordmark` | interface surfaces, metal pieces at three times the size they are drawn, painted lettering | WebP | panels, buttons, frames, the title, how a battle ended |
| `icon512`, `icon192` | the app icon, full-bleed | PNG | the home screen of a phone |

Element colours are part of each description, not of the style: Fire red and orange, Water blue, Nature green, Light gold, Dark violet. A hero's background and a gem take their element's colour so a player can read the element before reading the name.

## Set up (once)

You need an Apple Silicon Mac with 16 GB of memory or more. The model runs on the Mac itself: no account, no API key, no cost per picture.

```
pip install uv                                    # fetches a Python that MLX has wheels for; the newest Python has none
uv venv --python 3.12 .venv-art
uv pip install --python .venv-art/bin/python -r tools/art/requirements.txt
```

The first picture downloads the image model (Z-Image Turbo, about 8 GB) and the first cut-out downloads the matting model (about 1 GB), into your home folder. On an M4 Pro with 24 GB one picture takes about 95 seconds and runs the fans; the 38 characters, gems and backgrounds took 65 minutes in one go.

`quantizeBits` in `art.json` is 6, which fits 24 GB. On a 16 GB Mac set it to 4: the pictures will differ slightly from the committed ones, so repaint only what you are adding.

**No Apple Silicon Mac?** Print the prompt and paint it with any image generator, then let the script finish it:

```
.venv-art/bin/python tools/art/generate.py foes/goblin --prompt
.venv-art/bin/python tools/art/generate.py foes/goblin --finish ~/Downloads/goblin.png
```

(`--finish` needs only `pillow` and `rembg` from the requirements.)

## Adding a picture: the loop

1. **Describe it in `art.json`.** Copy an entry of the same kind and change `id`, `name` and `subject`. The `id` is the file's path under `art/` without the extension, and it must be what the game will ask for: a hero is `heroes/<its name in lower case>`, a foe is `foes/<its key in FOES>`.
2. **Paint a few candidates.** Seeds are just different rolls of the dice:
   ```
   .venv-art/bin/python tools/art/generate.py foes/basilisk --seeds 1 2 3 4
   ```
   They land in `tools/art/out/`. Nothing in `art/` changes yet.
3. **Choose at game size, not at full size.** Write the seed you prefer into the entry, then:
   ```
   .venv-art/bin/python tools/art/generate.py foes/basilisk
   python3 -m http.server          # then open http://localhost:8000/tools/art/gallery.html
   ```
   The gallery shows the picture where the game will: a hero in its ring at four sizes, a foe on its chapter's background beside its neighbours, a gem on a board. A picture that is wonderful at 1024 px and unreadable at 64 px is the wrong picture. Look for: does the silhouette read; is a hero's face inside the circle; does a foe's size make sense next to the others; does it look painted by the same hand.
4. **Wire it into the game** (a hero or foe also needs its entry in `js/data.js`) and run the tests. `tools/tests/test_pictures.py` fails if the game can show something whose picture is missing or broken.
5. **Commit `art.json` and the file under `art/` together.** The seed in `art.json` is the record of which candidate was chosen; with the same model, quantisation, steps, prompt and seed, the script paints the same picture again.

## The acceptance checks: run every one before a picture is committed

A picture is not done when it is painted. It is done when it has passed these checks **in the gallery, at game size, next to its neighbours**, and you can say which checks you ran. An agent reports them in the pull request with a gallery screenshot; "looks good" is not a check. Each check is here because a picture failed it once.

**Every picture**

| Check | How | Failed once as |
|---|---|---|
| It is the thing that was asked for | Read the description again, then look | a "corner bracket" that came out as a whole chest; gems painted as finger rings |
| It is painted by the same hand as its set | Put it beside the others of its kind in the gallery | one background flat and cartoon-like beside three painterly ones |
| No stray text, letters, numbers, signatures or frames | Zoom to 100 % once | nonsense lettering on a coin's rim; a portrait with a rounded card border painted in |
| Nothing is cut by the picture's edge | Look at all four edges | a dragon's wing ending in a straight line |
| It survives its smallest size | Look at the smallest size the game uses, not the largest | an app icon whose gem was a speck at 96 px |

**Hero portrait**
- The face is inside the circle at 44, 64, 78 and 130 px, and the eyes are in the upper half.
- The two or three identifying features are visible at 64 px (the plume, the antlers, the mask).
- The background carries the hero's element colour and is not busier than the face.
- No dark frame or vignette painted into the edges: in a round frame it shows as flat cut sides.

**Foe (cut-out)**
- The cut is clean on the chapter background it will stand on: no halo of studio grey, no missing limb, no hole in the body. Check dark foes on dark ground especially.
- Its feet are on the ground line of the background, level with the foes beside it.
- Its size is right **relative to the others**: smaller than what should loom over it, larger than what it should loom over. Compare in "three foes side by side", then fix `figureScale`, never the CSS.
- It reads as a silhouette: squint, or look at it at 52 px.
- It faces the player.

**Gem**
- Five shapes a player can tell apart without colour: look at the board in greyscale.
- It fills its cell, and the power-gem, ice and root overlays still read on top of it.
- Loose stone only: no setting, no ring, no chain.

**Background and map**
- The bottom third is calm and dark enough that every foe of the chapter reads against it.
- Nothing in it looks like a character or a creature.
- The chapter's landmark is visible behind the interface, not hidden under a bar.

**Effect (painted on black)**
- The background is pure black to the edges: blended with `screen`, any grey haze shows as a glowing rectangle. Check it in the gallery on a bright part of a stage.
- Its direction matches its use (a bolt that must run left to right does).
- Nothing else is in the picture.

**Interface piece**
- A surface (wood, iron, brass) still reads as that material at the size it is used. Hammered iron squeezed into a 12 px border turns into grey smoke; use a surface on pieces wide enough to show it.
- An ornament looks like a made object lit from one side, with thickness. If it reads as a CSS border, it is wrong.
- One frame per thing. A portrait in a ring in a tile in a riveted band is three frames too many.

**What holds a gem (ice, a vine)**
- A thing that wraps a gem is painted with that gem, never laid over it: the five stones have five shapes, and a coil that fits the round one floats beside the teardrop. Painted together, the vine also takes the stone's light and throws its shadow on it.
- It covers the gem, and its rim stays thin. A thick rim round an untouched gem reads as a picture frame, not as ice.
- The gem's colour comes first: feathery frost over the whole stone looked frozen too, and hid the colour the player has to match.
- On a board with all five gems, at 30 px and at 66 px, each gem under it is still named at a glance: the player has to match it.
- A matched gem still glows through it, and is told apart from one that is only held.

**App icon**
- Full-bleed: the background reaches every edge (a phone applies its own mask; an icon painted with its own rounded corners and a white margin is rejected).
- The subject fills about two thirds of the square and still reads under a round mask and a rounded-square mask at 96 px.

When a picture fails: change the description or the seed and paint again. Never fix it in an editor, and never accept it "for now".

## Writing a description that works

These are the things that went wrong while the first set was painted, and what fixed each.

- **Describe what is visible, in nouns.** "A battle-worn human knight in his thirties with a short beard and a scar on his cheek, polished steel plate armour with gold trim, open-faced steel helm with a flowing crimson plume" paints a knight. "A brave leader" paints anyone.
- **Keep the two or three features that make the character itself.** Thorn has antlers, Vex a mask, Morrow a scythe, the Shardling one golden eye. Say them first; they are what survives at 64 px.
- **The model reads words literally, and picks the commonest meaning.** "A ruby set in a thin gold ring" painted five finger rings. Adding "no ring" fixed one seed out of two. What fixed it for good was describing the thing itself ("a single large loose cut gemstone") and dropping the word that had another meaning. When a picture comes out as something else, look for the word that caused it before trying more seeds.
- **Ask for the framing you need, with numbers.** "The whole creature inside the frame" still let a dragon's wings touch the edge, and a cut-out wing with a straight edge shows. "Small enough to fit entirely inside the central three quarters of the picture, nothing touching the picture edges" did not.
- **Cut-outs need a plain background that is not the figure's colour.** "Isolated on a plain flat dark charcoal studio background" separates cleanly, even for black dragons and violet wraiths, because the matting model looks for the object, not for a colour.
- **A foe's size is a number, not a prompt.** Every figure is painted to fill its picture, so a goblin came out as tall as an ogre. `figureScale` in the entry (1.0 for the Wyrm, 0.6 for the goblin) is applied when the figure is cut, and every figure stands on the same ground line. Give a new foe a value between its neighbours'; the gallery shows whether it is right.
- **Backgrounds leave room for the fighters.** "An empty flat stretch of dark ground across the bottom third, the edges falling into shadow" keeps the foes readable. A background that is busy where the foes stand is repainted.
- **One scene can come out in another hand.** The first Frostfang Peaks was flat and cartoon-like beside three painterly scenes. Nothing in the prompt was wrong; the next seed matched. Compare a new picture with its set, side by side, before keeping it.
- **Effects are painted on black on purpose.** Fire, lightning and light are glow; blended with `screen` the black disappears and the glow adds to the scene, with no cut-out and no halo. Ask for one effect, its direction in the frame ("streaking straight down", "running from the left edge to the right edge"), and "nothing else in the picture".
- **When words cannot place a thing, sketch it.** "A vine wound three times around the stone" gave a wreath, a small tornado in front of the gem, a vine around a boulder, and twigs tucked at the edge. What worked was a rough sketch to paint over: `paintedOver` names the painting underneath, `tools/art/vine_sketch.py` draws three loops from that gem's outline, and the model paints at `sketchStrength` 0.4. Nearer 0 it forgets the sketch and the stone; well above 0.4 it leaves the sketch as it is.
- **A letter is sketched too, never only asked for.** "The numeral I" came out as a C and as an L. `tools/art/numeral_sketch.py` lays the numeral and the claws on the gem, and the model turns them into metal. Silver, because it reads on all five stones: gold sinks into the yellow topaz. Saying "no claws" painted claws: leave out what you do not want.
- **Text usually fails; a single word is the exception** (the logo, Victory, Defeated). Z-Image can write a short word when told exactly which, once ("the single word "EMBERFALL"… correctly spelled, written exactly once"). Check every letter. Anything longer belongs in HTML.
- **Never name a real game, film or living artist in a prompt,** and never paint someone else's character. The style sentence describes a look in plain words; that is enough, and it keeps the game's art its own.

## What not to do

- Do not touch up a picture in an editor. The next person cannot repeat it. Change the description or the seed.
- Do not commit `tools/art/out/`. The full-size paintings are large and can be repainted.
- Do not add a picture in a second style "for variety". Variety comes from the subjects.
- Do not scale a foe in CSS or in the game's data to fix its size. Fix `figureScale` and cut it again, so every screen agrees.

## How this came about

The game's first art was SVG drawn path by path inside the code: 9 heroes and 20 foes, about a third of the game's size, and stiff. Three SVG styles were prototyped and compared before the owner pointed at painted card art as the look to reach. No amount of path-drawing reaches that, so the technique changed instead of the drawings: describe, paint, choose, cut. The 76 KB of SVG art code became a module of about forty lines that returns file names.
