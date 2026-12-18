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

A design reading, to be tested with people rather than assumed: an interface for this kind of blend could let users *say* contours and texture and keep a continuous control for colour.

## Limits

- **No participants.** The "words" condition is simulated by snapping to evenly spaced levels. People do not map words to numbers that consistently, so these errors are a lower bound on the real cost of words.
- **The metric is a proxy.** Mean ΔE over all pixels under-weights thin structures. Contours cover few pixels but catch the eye, so the low numbers for contours may understate what a viewer would notice. A structure-aware measure or, better, a discrimination task with people would settle it.
- **The blend is not a generative model.** Diffusion and vision-language models respond to wording far less predictably than this test bed. The method carries over; the numbers do not.
- **Synthetic images.** Reproducible, but narrower than photographs.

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
index.html, app.js   the page: live comparison and figures
```

## Citing

See `CITATION.cff`.

## Licence and credits

MIT.
