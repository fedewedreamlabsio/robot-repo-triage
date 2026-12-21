# Robot repo triage

An STL file can be a part you can print or a mesh used only in simulation. This TypeScript library looks at where the file lives, what sits beside it and what the README says to decide which robotics repositories deserve a closer look.

Extracted from [Open Robotz](https://openrobotz.com/developers). It works locally on repository metadata, paths and text. It makes no network requests and has no runtime dependencies.

## Try three versions of the same arm

Use Node.js 24 and npm.

```sh
git clone https://github.com/fedewedreamlabsio/robot-repo-triage.git
cd robot-repo-triage
npm ci
npm run build
npm run demo
```

The [example](examples/compare.mjs) keeps the project description and popularity fixed. Only the files change.

| File tree | Decision | Reason |
| --- | --- | --- |
| `meshes/link.stl`, `arm.urdf` | rejected | `simulation_assets_only` |
| `print/link.stl` | parked | `thin_hardware_evidence` |
| `print/link.stl`, `docs/bom.csv`, `assembly_guide.pdf` | eligible | `hardware_documented` |

A fourth outcome, `watchlist`, covers announced robots whose files have yet to ship.

## Inspect the evidence

After building, run this from the repository root.

```sh
node --input-type=module <<'JS'
import { classifyFiles } from './dist/index.js'

const files = classifyFiles([
  'print/link.stl',
  'meshes/link.stl',
  'docs/bom.csv'
])
console.log(files.printable, files.meshOnly, files.bom) // 1 1 1
JS
```

For a full decision, pass a [`RepoMeta` object](src/repo-triage.ts), the classified files and the README text to `triageRepo`. The [working example](examples/compare.mjs) includes every required field.

| Function | What it returns |
| --- | --- |
| `githubRepoFromUrl(url)` | A normalized GitHub owner and repository name, or `null`. |
| `classifyFiles(paths)` | Counts of CAD, electronics, code, documentation and simulation files. |
| `readmeEvidence(text)` | Clues about design links, costs, licensing and release plans. |
| `triageRepo(meta, files, readme, options)` | A decision, reason codes, category, supporting evidence and review priority. |

**Eligible means worth reviewing.** A design may still be incomplete, unsafe to build or subject to different hardware and software licenses. Check the actual files and their terms before relying on them.

Priority is a separate score from 0 to 100. It uses stars, the number of documented parts, recency and independent mentions. Supply `options.now` as a fixed `Date` for repeatable scoring, and `options.signalCount` when you have more than one source.

## Develop

`npm test` runs the [classification tests](tests/repo-triage.test.ts) and [URL cases](tests/repo-url.test.ts). For a new rule, include a case that should match and a similar one that should stay out.

[MIT license](LICENSE)
