# gallery

Every screen part (a block, a page, a layout or an overlay) has a shape record that names its parts, its states and the review of its
shots, and a coded part is compared with its approved drawing before anyone calls it done (owner: a screen is not done from tsc alone).

## Terms
- **Shape record**: `gallery/shapes/<kind>s/<Name>/shape.yaml` (`kind` block, page, layout or overlay), with the source folder it
  draws (`source`), the route it is seen at (`at`), its `parts` and its `shapes`. Git ignores the shots; only the record is tracked.
- **Shape**: one named state of the part (`ready`, `empty`, `ci-red`...): the parts it has and the sample data it is drawn from, a
  file under `gallery/data/<area>/`.
- **Review**: the rounds of a record, each with the shots it judged at 1440 and 390 (by hash) and its findings; a finding names the law
  it cites, the root of the fault and a verdict (`fixed`, `kept` with its reason, or `open`).
- **Flow**: a named sequence of screens in `gallery/flows.json`.

## Rules
1. A part that cannot be explained by a law and a Grammar reference is a bug, fixed before reporting.
2. After a part is coded it is shot at 1440 and 390, full page, and compared with the approved drawing (layout, gaps, alignment, type
   sizes, component choice); the differences are fixed, or kept with their reason, before the owner is told it is done.
3. The gallery holds the current state only: no `before/` folder, no variant file names.
4. The gallery is the app's own Vite gallery, never a temporary folder or a hand-made page.

## Example
`gallery/shapes/blocks/ProjectsList/shape.yaml` draws `fe/apps/app/src/components/blocks/ProjectsList` at `/projects` in three shapes,
`ready`, `ci-red` and `empty`, each from its data file under `gallery/data/projects/`.

## Don't / Instead
- Don't report a UI as done with no shot and comparison; shoot, compare, fix, then report.
- Don't keep old shots beside new ones; replace them.

## Where
`gallery/shapes/`, `gallery/data/`, `gallery/flows.json`, `gallery/vite.config.js`, `scripts/integration/`

Related: [surface-layering](surface-layering.md), [theme-and-type](theme-and-type.md), [app-shell](app-shell.md)
