# Words or sliders?

A small measured study: when a continuous image setting is *said* with a few words instead of *set* with a slider, how far does the result drift, and for which settings does it matter?

**[Live page](https://1rh7.github.io/words-or-sliders/)** · runs in the browser and in Node, with no dependencies and no AI model.

![Sliders, the same settings in five words, and the difference](docs/interface.png)

## Question

Text prompts describe continuous things with a handful of words: *a little* texture, *mostly* the second image's colours. A slider can say 37%. Interfaces for image generation mix both, often without a stated reason for which setting gets which.

I wanted a number for the cost of words: if a setting can only take *k* verbal levels, how different is the image from the one the user meant? And is that cost the same for every setting?

## Method

**Test bed.** A deliberately simple blend of two reference images, written from scratch in `core.js`: the *shape* of image A (lightness, Sobel contours) is rendered with the *material* of image B (a six-colour palette found by k-means, and fine texture taken as the image minus its blur). Four settings in [0, 1] control it: contours, colours (A's palette → B's), texture, contrast. It is not a generative model. I chose it because every setting has a known, smooth effect, so any loss measured comes from the wording and not from model noise.

**Images.** 8 "shape" images × 8 "material" images, generated from seeds (landscapes with silhouettes; veined colour noise). 64 pairs at 240×160 pixels. Procedural images keep the experiment reproducible and free of copyright.

**Words.** A verbal scale with *k* levels, endpoints included: *k* = 3 is none / half / fully. A setting is "said" by snapping it to the nearest level. I tested *k* = 2, 3, 5, 7.

**Measure.** Mean CIE76 colour difference (ΔE\*ab) over all pixels between the image set exactly and the image rebuilt from the words. As a yardstick, ΔE ≈ 2.3 is often quoted as just noticeable for flat colour patches (Mahy et al., 1994).

**Design.** 12 random settings per pair (768 cases). For each: word one setting and keep the other three exact; then word all four. Separately, sweep each setting from 0 to 1 in 20 steps to measure how much it changes the image and how evenly.

## Results

> **Read with the external check below.** The numbers in this section are for images I generated. On real images (2026-12-19), three of the five results did not hold: the ranking of the settings depends on the images.

![Error by number of words, and total effect of each setting](docs/results.png)

Mean ΔE when one setting is worded (others exact):

| Setting worded | k = 2 | k = 3 | k = 5 | k = 7 | ΔE travelled over its full range |
|---|---:|---:|---:|---:|---:|
| contours | 0.82 | 0.45 | 0.26 | 0.21 | 5.0 |
| texture | 0.68 | 0.42 | 0.29 | 0.24 | 5.9 |
| contrast | 4.28 | 2.53 | 1.28 | 0.91 | 20.1 |
| colours | 13.50 | 6.57 | 3.43 | 2.23 | 54.0 |
| all four | 15.06 | 7.58 | 3.91 | 2.57 | |

1. **The four settings are not equally worth a slider.** Over its range, the colour setting moves the image about 11 times more than contours or texture.
2. **For contours and texture, two words are enough by this metric.** A plain yes/no leaves under 1 ΔE.
3. **For colours, words are not enough.** Five levels leave 3.4 ΔE and seven still leave 2.2. Contrast needs about five.
4. **Errors add up.** With all four settings at five levels, the mean error is 3.9 ΔE and 24% of cases stay under 2.3 (48% with seven levels). Across the 64 image pairs the mean ranges from 2.5 to 5.8.
5. **A null result.** I expected that placing the words at equal steps of *effect* rather than equal steps of *value* would reduce the error. Fitted on 32 pairs and tested on the other 32, it made no difference (4.03 vs 4.04 ΔE at five levels). Three of the four settings already respond evenly along their range; only contrast does not.

A design reading, to be tested with people rather than assumed: an interface for this kind of blend could let users *say* contours and texture and keep a continuous control for colour. The external check below does not support this reading as a general rule: on real images contours were the setting that words served worst after contrast, and colour was served better.

## External check on real images

Added on 2026-12-19. The plan, with what would count against each result, was committed before any image was downloaded: [EXTERNAL_CHECK.md](EXTERNAL_CHECK.md).

**Images.** 32 images from The Metropolitan Museum of Art Open Access collection ([`metmuseum/openaccess`](https://huggingface.co/datasets/metmuseum/openaccess) on Hugging Face, CC0), drawn at random with a fixed seed: 16 as shape, 16 as material, 256 pairs, 3,072 cases. No image was chosen or removed by eye. They are objects, textiles, prints and a few paintings, mostly photographed on a plain background (`data/met/manifest.csv`). The code after image loading is the code of the study, unchanged.

Mean ΔE when one setting is worded (others exact), real images:

| Setting worded | k = 2 | k = 3 | k = 5 | k = 7 | ΔE travelled over its full range | same, generated images |
|---|---:|---:|---:|---:|---:|---:|
| contours | 2.56 | 1.32 | 0.74 | 0.54 | 12.8 | 5.0 |
| texture | 1.01 | 0.56 | 0.33 | 0.26 | 5.9 | 5.9 |
| contrast | 4.22 | 2.08 | 1.14 | 0.82 | 18.5 | 20.1 |
| colours | 4.18 | 2.09 | 1.12 | 0.79 | 17.8 | 54.0 |
| all four | 8.12 | 3.91 | 2.06 | 1.42 | | |

| Result on generated images | On real images | Verdict |
|---|---|---|
| 1. Colours change the image about 11 times more than contours or texture | Colours 17.8, contrast 18.5, contours 12.8, texture 5.9. Colours are no longer the strongest setting; the ratio to contours is 1.4 | **does not hold** |
| 2. For contours and texture, two words are enough | Texture: 1.01 ΔE at k = 2, 93% of cases under 2.3. Contours: 2.56 ΔE, above the yardstick, 56% of cases under it | **holds for texture, not for contours** |
| 3. For colours, five words are not enough | 1.12 ΔE at k = 5, 91% of cases under 2.3 | **does not hold** |
| 4. Contrast needs about five words | 4.22 at k = 2, 2.08 at k = 3, 1.14 at k = 5 | holds (three words are already under the yardstick on average) |
| 5. Spacing words evenly in effect makes no difference | 2.10 against 2.06 at k = 5 on held-out pairs, a 2% difference | holds |

**What this changes.** The claim that colour deserves a slider while contours can be said was a property of my generated images, not of the blend. My "material" images were built to be colourful and my "shape" images to be greyish, so moving from one palette to the other was a very large change. Two museum photographs usually have closer palettes, and stronger edges. With all four settings said in five words, the real images are also easier overall: 2.06 ΔE and 67% of cases under the yardstick, against 3.91 and 24%.

**What carries over.** In both sets the error of a worded setting follows how much that setting changes the image: the mean error at k = 2 is close to a quarter of the distance travelled over the full range (colours: 17.8 / 4 = 4.5 against 4.18 measured; generated images: 54.0 / 4 = 13.5 against 13.50). Which setting needs a continuous control therefore depends on the images at hand, and can be estimated from a sweep before building the interface. That is a narrower conclusion than the one I first wrote.

**Limits of the check.** The Hugging Face row service refused 21 of the 53 rows drawn (HTTP 422), before any image was seen; the 32 images are the first usable rows in the order drawn. If those refusals depend on the image (for example its size), the sample is not a uniform draw from the collection. Museum photographs are one kind of real image. Everything else in the limits below still applies.

Reproduce: `python experiments/fetch-met.py` (needs Pillow; the 32 images are already in `data/met/`), then `node experiments/run-real.mjs` (about five minutes; writes `results/results-real.json`).

## Limits

- **No participants.** The "words" condition is simulated by snapping to evenly spaced levels. People do not map words to numbers that consistently, so these errors are a lower bound on the real cost of words.
- **The metric is a proxy.** Mean ΔE over all pixels under-weights thin structures. Contours cover few pixels but catch the eye, so the low numbers for contours may understate what a viewer would notice. A structure-aware measure or, better, a discrimination task with people would settle it.
- **The blend is not a generative model.** Diffusion and vision-language models respond to wording far less predictably than this test bed. The method carries over; the numbers do not.
- **Synthetic images.** Reproducible, but narrower than photographs. The external check above shows how much this mattered: three of the five results changed on real images.

## What I would do next

- Ask people to reproduce a target image with words only, sliders only, or both, and measure error and time.
- Collect how people actually word a setting ("a bit", "quite", "barely") and how consistently those words map to values, between people and for the same person.
- Repeat the measurement on a real image-generation model, where the same word does not always produce the same change.

## Reproduce

```bash
node experiments/run.mjs   # about a minute; writes results/results.json and results/results.js
```

Then open `index.html` (no build step). The page recomputes the comparison live for any pair of images, including your own, and draws the figures from `results/results.js`.

## Files

```
core.js              test images, blend, CIELAB difference, verbal scales (browser + Node)
experiments/run.mjs  the experiment
results/             results.json (numbers), results.js (same, for the page)
EXTERNAL_CHECK.md    plan of the check on real images, written before it was run
experiments/fetch-met.py, run-real.mjs   the check
data/met/            the 32 images (CC0) and their manifest
results/results-real.json   its numbers
index.html, app.js   the page: live comparison and figures
```

## Corrections

**2026-12-19.** Added the external check on real images. Three of the five results stated for generated images did not hold there (the ranking of the settings, two words for contours, five words not enough for colours). The original numbers are unchanged and still describe the generated images; the conclusions drawn from them are now qualified in the text.

## Citing

See `CITATION.cff`.

## Licence and credits

MIT for the code and text. The images in `data/met/` come from The Metropolitan Museum of Art Open Access collection and are in the public domain (CC0 1.0).
