# Parole: art style brief

What this is for: choosing the look of Parole before anyone makes final art. The plan in [game-design.md](game-design.md) describes the world (a world made from notebook paper and pencils, with Mati as the guide). This brief turns that into pictures. It gives four clearly different directions and the same three test prompts for each one, so the directions can be compared fairly.

How to use it:
1. Paste each direction's three prompts into an image generator (see [Tools](#tools)).
2. Make 4 to 8 images per prompt and keep the best one or two.
3. Put the winners side by side, choose one direction, and show the shortlist to your daughter without explaining it.
4. Give Claude the chosen images. They become the style reference for every later picture and for the next mockup.

## What the art must do

These rules come from the design plan and the project rules. Every direction has to follow them.

- **Text is never part of a picture.** Generators get letters wrong, and every word must use Parole's font (Andika) and its vowel and consonant colours. Leave plain space where the app will put text.
- **Reading areas stay calm.** On game screens, the lower half is plain paper or a soft flat colour with no pattern. The scene goes around it, never behind the words.
- **Pictures never give away the answer.** An object illustration appears only after she has read the word.
- **One clear focus per screen.** One path, one big button and one character. No clutter, confetti or extra stars.
- **Mati stays 2D.** Research on learning companions found 2D characters did better than 3D ones (game-design.md §2).
- **Warm and calm, not hyper.** Muted, natural colours with one bright accent. Nothing neon.
- **It works at phone size.** Shapes have to read clearly at 390 px wide, so avoid tiny details.
- **It must be our own.** Don't name existing games, studios, characters or living artists in prompts. Describe the look instead.

## Mati, the guide

Mati is a small, round hedgehog whose spines are short coloured pencils: orange, teal, yellow, red, green and purple, each with a sharpened wooden tip. Mati has a warm brown body, a cream face and tummy, small round ears, dark friendly eyes with a highlight, rosy cheeks, a small dark nose and short arms. Mati is curious, kind and patient, and never silly or loud.

**Poses needed later** (one image each, transparent background):

| Pose | When it's used |
|---|---|
| Waving | On the map and the home screen |
| Listening, with a paw behind the ear | While a word plays |
| Pointing | Help step 3, showing the answer |
| Cheering, with both arms up | A win |
| Thinking, with a paw on the chin | She is choosing, so Mati stays still |
| Breathing calmly, with eyes closed | The calm corner |
| Asleep, curled up | A finished session or a break |

## The four directions

### A. Paper cut-out diorama (recommended first)
Layers of cut coloured paper and card, with visible paper texture, slightly rough cut edges and soft real shadows between the layers, like a handmade shadow-box. Pencils, erasers and notebook paper appear as props in the world. This fits the notebook world best and feels handmade without looking messy.
- Palette: warm paper white, sage and olive greens, soft sky blue, mustard yellow, terracotta. Orange is the one accent.
- Style keywords: *layered cut paper, craft paper texture, soft shadows between layers, handmade diorama, gentle daylight, children's picture book*

### B. Gouache picture book
Painted with opaque gouache, with visible brush texture and soft edges, in the style of a warm European picture book. Simple shapes and generous space. It feels like a book you'd find in an Italian school library.
- Palette: creamy off-white, muted teal, ochre, soft coral, pine green.
- Style keywords: *gouache illustration, visible brush texture, matte, soft edges, warm European children's picture book, simple shapes*

### C. Soft clay
Characters and props look modelled from soft plasticine, with fingerprint texture, rounded forms and soft studio light. It's very tactile and friendly. The risk is that it reads as 3D, so keep it flat-lit and seen from the front.
- Palette: pastel peach, mint, butter yellow, soft lilac, warm grey.
- Style keywords: *handmade plasticine, soft clay texture, rounded, frontal flat lighting, minimal, cosy*

### D. Clean modern vector
Flat vector shapes with soft gradients, a light grain texture, no outlines and gentle rounded geometry. It's the cleanest option and the easiest to animate, but has the least personality unless the colours are bold.
- Palette: deep teal, warm sand, coral, sunflower yellow, off-white.
- Style keywords: *flat vector illustration, soft gradients, subtle grain, no outlines, rounded geometric shapes, modern children's app*

## The three test prompts

Use the same three prompts for each direction. Replace `[STYLE]` with that direction's style keywords and `[PALETTE]` with its palette line.

**1. Mati: character sheet**
```
A small round friendly hedgehog character whose spines are short coloured pencils (orange, teal, yellow, red, green, purple) with sharpened wooden tips. Warm brown body, cream face and tummy, small round ears, dark kind eyes with a highlight, rosy cheeks, small dark nose, short arms. Shown three times: front view waving, side view, and cheering with arms up. [STYLE]. Colours: [PALETTE]. Plain off-white background, no text, no letters, children's app mascot, calm and kind expression.
```

**2. The map (home screen)**
```
Portrait phone screen illustration, 9:16. A gentle hilly landscape seen from slightly above, with one winding path climbing from the bottom right to the top left. Along the path, seven empty round clearings like stepping stones, evenly spaced, left blank. Small trees whose trunks are pencils, eraser-shaped rocks, a notebook-paper sky with faint squared grid lines, a few soft clouds. The lower part of the path is in full colour; the upper part fades into a light pencil sketch, uncoloured. Lots of calm space, no characters, no text, no letters, no numbers. [STYLE]. Colours: [PALETTE].
```

**3. A game screen (the syllable train)**
```
Portrait phone screen illustration, 9:16. Top 40%: a small cheerful steam train with an engine and two empty open wagons on a track, crossing gentle hills with pencil trees, soft sky. Bottom 60%: a large plain empty area of soft cream paper with no pattern and no objects, to hold buttons later. No characters, no text, no letters. [STYLE]. Colours: [PALETTE].
```

Prompt tips:
- If letters still appear in the picture, add "absolutely no writing or symbols".
- Once you like an image of Mati, use it as the reference for every later image, so the character stays the same. In Midjourney that's the character or omni reference; in ChatGPT, upload the image and say "the same character".
- Once a direction is chosen, use one winning image as a style reference for everything that follows.

## Tools

| Tool | Good at | Cost (check before paying) |
|---|---|---|
| ChatGPT images | Following long prompts, keeping a character the same, editing ("make the path wider") | Included in the paid plan |
| Midjourney | The most beautiful painterly and paper looks; style and character references | from about $10 a month |
| Recraft | Sets in one consistent style, transparent backgrounds, vector output | free tier, then about $10–12 a month |

For the final assets we'll need character poses and props as PNGs with transparent backgrounds. Backgrounds should be about 1170 × 2532 px and stay plain where the app puts text. Claude cuts, compresses (to WebP) and animates them in the app.

Check each tool's terms for using images in a free app you build. Some free tiers don't grant those rights.

## How to choose

Show your daughter the finalists without any explanation. Watch which one she points at or wants to "go into". Then check the choice against these questions:
1. Would the game screen still feel calm with words on it?
2. Does Mati look kind, and not like a toy advert?
3. Does it still look good shrunk to phone size?
4. Could we make 50 more pictures in this style? A style that's hard to repeat gets expensive.

If two directions tie, choose the one with the plainer reading area.
