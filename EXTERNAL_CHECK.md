# External check on real images

**Written and committed on 2026-12-19, before the images were downloaded and before anything was computed on them.**

## Why

The study measured the cost of words on 64 pairs of images that I generated from seeds. One of its stated limits is "Synthetic images. Reproducible, but narrower than photographs." This check repeats the same measurement, with the same code and the same settings, on real images that I did not make and did not choose.

## Images

The Metropolitan Museum of Art Open Access collection, as published on Hugging Face (`metmuseum/openaccess`, licence CC0 1.0, 259,874 rows when this was written).

Selection (`experiments/fetch-met.py`): row numbers are drawn at random with seed 2026. The first 16 usable rows are the "shape" images (A) and the next 16 are the "material" images (B). A row is skipped only if its image cannot be downloaded or opened. No image is looked at before it is selected, and none is removed afterwards. Each image is centre-cropped to 3:2 and resized to 240×160, the size used in the study.

This gives 16 × 16 = 256 pairs.

## Measurement

Identical to the study (`experiments/run.mjs`): 12 random settings per pair (3,072 cases), levels k = 2, 3, 5, 7, one setting worded then all four, mean CIE76 ΔE; a sweep of each setting in 20 steps; levels spaced evenly in effect fitted on half of the pairs and tested on the other half. Script: `experiments/run-real.mjs`.

## What the study claims, and what would count against it

| Claim on generated images | Counts against it on real images |
|---|---|
| 1. Colours change the image far more than contours or texture (about 11 times over the full range) | the colour setting does not have the longest path, or the ratio to contours and texture is below 3 |
| 2. For contours and texture, two words leave a mean error under 1 ΔE | a mean error at k = 2 above the 2.3 yardstick for either setting |
| 3. For colours, five words still leave a mean error above the 2.3 yardstick | a mean error at k = 5 below 2.3 |
| 4. Contrast needs about five words (2.53 at k = 3, 1.28 at k = 5) | the mean error at k = 5 is above 2.3, or already below 2.3 at k = 2 |
| 5. Spacing the words evenly in effect instead of in value makes no difference (4.03 against 4.04 at k = 5) | a difference of more than 10% of the error at k = 5 on the held-out pairs |

The numbers themselves are expected to differ: real images have other colours and other textures than my generated ones. The check is about the ordering and the thresholds above. Whatever comes out is reported.

## Limits that this check does not remove

No participants, a pixel-wise metric, and a blend that is not a generative model. Museum photographs are also a particular kind of image: many are objects on a plain background.
