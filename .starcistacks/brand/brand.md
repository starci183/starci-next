# StarCi Next brand

How StarCi Next looks and sounds. Read this page before a screen is designed or a picture is prompted. There is one brand and it is this folder.
How a lesson is written is not brand: that is the writing prompts, `.starcistacks/writing/` (`essentials/lessons.md`, `essentials/lessons-audit.md`).

| file | holds |
| --- | --- |
| `brand.md` | name, colour tokens, type, marks, voice, what a picture is and where it may stand |
| `illustration.yaml` | the base prompt in force (`basePrompt`, version 3) and the structured next version (`next`, version 4, not in force) |
| `media.yaml` | the base prompt of a lesson's explainer poster (`bases.explainer`, version 1) |
| `references/` | the three pictures a prompt may attach |
| `shots/` | one file a picture: what it shows, never how it is drawn |
| `explainers/` | the subjects of the explainer posters and the script that writes their prompt files |

## Name

StarCi Next, always two capitalised words, written and spoken the same way.

## Colour

A colour is named by its token. The values live in one file, `fe/apps/app/src/modules/brand/brand.css`; a value is written here never, and in
`illustration.yaml` and `media.yaml` only because an image model cannot read a token.

| token | use |
| --- | --- |
| `--accent` | the one brand colour, violet: the primary button, the urgent count, focus, checked controls, and the single accent of a picture |
| `--accent-soft`, `--accent-soft-foreground` | the soft pair of a selected item; the foreground is also the link colour |
| `--success`, `--danger`, `--warning` | states only; in a picture only the explainer uses green and red, for the success path and a failure |

- Violet is scarce: under a tenth of a content area, one filled primary button a page. Danger never shares the violet hue.
- No second violet, red or grey is made up. The old Academy violet is gone.
- Light and dark are both required (owner 2026-09-29: "dark mode light mode phai co"): the system's choice by default, the learner's own choice kept.
  The dark theme comes from the theme tokens (owner 2026-11-08: "tối tự code vẽ chi, có token theme").
- Contrast follows HeroUI's soft pairs (owner 2026-09-30): a text pair holds 3:1 at least and aims at 4.5:1; a status shown as text or icon uses its soft pair.

## Type and marks

- One typeface for the whole app, Vietnamese included: the one `fe/apps/app/src/modules/brand/font.ts` loads. An explainer poster has its own two faces, named in `media.yaml`.
- Logo: `/brand/logo.png` of each web app, 40 px in the header beside the product name; never recoloured, stretched or put on a danger surface.
- Icons: Heroicons and its extension `@starci/heroicons`, no other set.

## Voice

- A mentor speaks to a learner who builds real backend systems: clear, direct, encouraging; never salesy, never playful about a mistake.
- Name the action, its result and the way back; promise nothing the product does not keep.
- Vietnamese first, English second. Engineering words stay English ("backend trả 409"); never "shop" or a story name for a part (owner 2026-11-27).

## Pictures

A calm, flat editorial drawing: even dark-grey outline, white and light grey shapes, one violet accent, a lot of empty space, no words.

- **One literal scene.** What the reader would really see, one idea, no metaphor (owner 2026-11-24).
- **No mascot by default** (owner 2026-11-24: "nhiều hình không cần linh vật nhé"). The Next helper, a small violet chip with a simple face (`references/helper-chip.png`, character B, the owner's choice), appears only when the
  shot asks for it, as it may on the error pages (owner 2026-11-24); then it is the only face. People are plain figures without a face.
- **Where one may stand:** page-level states only (first visit, a whole-page empty state, the paywall, 404, 500, Premium activated) and the learning art (areas, topics,
  lessons, categories). Never on a working screen, in a list or in a form.
- **Size:** square, 1024 px, shown at 160 px at 1440 and 120 px at 390, so it must read at 120 px. Learning art keeps the size of its slot. A picture that sits on the
  page's own ground, light or dark, has its ground cut out after drawing.
- **Explainer poster:** the one exception to "no words". A diagram read at one glance: title, one-line description, actors left to right, numbered steps, a pinned
  checklist, and a helper for each service that acts. Its look and measurements are `media.yaml`; the owner fixed them on 2026-11-27 ("1 size").
- The AI teacher (`statics/brand/starci-ai-teacher-v1.png`, `starci-ai-mark-v1.png`) is a picture of its own from the Academy: never redrawn or recoloured,
  and never a reference for a picture made here.

### Faults to keep out

Seen on 2026-12-23 in the present pictures; the `negative` list of `illustration.yaml` answers them.

| fault | seen in |
| --- | --- |
| violet drifts to lavender, worst where the helper is large | `illustrations/errors/not-found`, `illustrations/states/premium-activated`, `art/v2/topic-databases`, `art/v2/topic-messaging`, half of the explainers; the helper reference itself is lavender |
| the helper is drawn four ways: mitten hands and feet, white gloves and boots, black arms, two or three pins, round pin ends | `illustrations/errors/*`, `illustrations/empty/hoc-first-visit`, `art/explainers/*` |
| two kinds of people: blank round heads, and heads with hair | `art/categories/*` against `art/steps/*` and `art/stage-*` |
| a foreign colour: wood, skin, lamp light | `art/v2/area-empty-essentials`, `art/stage-interview`, `art/steps/reflect`, `art/steps/understand` |
| an arrow ends in the air, or an object floats | `art/lessons/distributed-cache/q5-redis-failover`, `art/categories/foundations`, `art/categories/reliability` |
| the subject nearly touches the edge, or is tiny and off centre | `art/lessons/distributed-cache/story`, `art/v2/area-locked`, `art/pro-learning-journey-v1` against `art/lessons/distributed-cache/q1-stale-after-del` |
| faint grain in the ground, one or two grey steps | the square pictures under `illustrations/`; clear in `references/helper-chip.png` |

## Drawing a picture

1. Write `shots/<name>.yaml`: subject, composition, camera, accent, empty space, its own negatives, ratio; `helper: true` or `people: <n>` only when the scene needs it.
2. While version 3 is in force the prompt is `basePrompt.text`, the canvas line, then the subject of the shot. A shot of version 4 is a trial until the version is switched on.
3. Attach `references/scene-objects.webp`; `references/scene-figure.webp` when there are people; `references/helper-chip.png` when there is a helper.
4. Keep `<name>.prompt.yaml` beside the picture under `statics/`. The owner approves a picture; an approved one is replaced only after he has seen both.

## Versions

- Illustration 3 (2026-11-24): the helper became optional. Version 2 the same day replaced 3D clay with the flat style. In force: 60 prompt files.
- Illustration 4 (`next`, written 2026-12-23): the same look said in parts. Not in force. Switching it on makes those 60 files stale at once, so it waits for the redraw.
- Explainer 1 (2026-11-27): in force, 10 prompt files. It is not touched by illustration 4.
