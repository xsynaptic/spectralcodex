# AGENTS.md

Spectral Codex is a long-form, photo-heavy digital garden: an Astro SSG monorepo (using pnpm workspaces) with React (stateful and complex) and standard web components (light interactivity) rendering mixed-script content (Latin, CJK, Vietnamese, Thai) via MDX. The root is the app (`src/`); `packages/*` hold content, shared utilities, the map island, build integrations, and scripts. Reuse from `src/lib` before adding utilities.

Project vocabulary (Entry, Location, Region, Theme, Chronology, Catalog, etc.) is defined in `.claude/glossary.md`. Read it before naming anything or writing user-facing copy.

Avoid adding anything to this file unless it is something important agents wouldn't already infer from the codebase.

## Commands

Scripts live in `package.json`. Only the ones with a catch are worth stating here:

- **`pnpm build`: run it sparingly.** It is slow under memory pressure; the maintainer builds manually.
- `pnpm check`: report-only quality gate. Mutates nothing, so run it freely.
- `pnpm fix`: the mutating twin of `pnpm check` (autofixes, then reports what it could not fix). Somewhat slow; run once after a chunk of work, not repeatedly.
- `pnpm render-images`: renders the images the last build published; `deploy-site` runs it, so run it by hand only when asked.

## Project conventions

- **Images are referenced by URL, never imported** (Vite/Rolldown runs out of memory on the large library); every URL comes from a preset in `packages/shared/src/images.ts`, `pnpm render-images` writes the files, and dev renders them on demand under `/_img`.
- **Build-time validation is load-bearing**: internal IDs (locations, regions, themes, series), geospatial placement, and Zod schemas are checked during the build, so a bad reference fails loudly rather than shipping.
- Scripts in `packages/scripts` run on Node's built-in type stripping. It can't handle JSX, and the type checker won't tell you. `render-opengraph` is the one script with JSX, so it loads through `node --import tsx`. Don't use the `tsx` CLI: on Ctrl-C it kills a long run before the run can save its progress.
- Before creating a file or adding an import across packages or zones, run `pnpm exec fallow guard <files>`; it prints what that path may import and which rules apply.
- Before changing a file, `grep -rl <path> verify/` shows whether a formal model of it (`verify/models/`) needs updating too.
- Dynamic route files must be lowercase: `[...id].astro`, not `[...ID].astro`.
- Do not import from the main Astro app (`src/`) into anything under `packages/**` (the Vite/Rolldown build breaks on it). Duplicate the needed types locally in the package and leave a comment naming the source. Keep the duplication minimal.
- Reach for remeda (`import * as R from 'remeda'`) where it improves types or readability: multi-step collection pipelines (`R.pipe`), multi-key `R.sortBy`, `R.isIncludedIn` to narrow to a literal union, typed object helpers (`R.keys`, `R.pickBy`, `R.omit`) over `as` casts on `Object.*`, and `R.funnel` for throttling outside React state. Native methods for single steps (`.filter`, `.toSorted`, `.at`). It tree-shakes, so client code may use it.
- We prefer conditional rendering without abusing logical operators: `{condition ? <Element /> : undefined}`, never `{condition && <Element />}`.
- Client storage keys (localStorage, sessionStorage, IndexedDB) take the `scx-` prefix in kebab-case and live in a constants file, never as a literal at the call site; a pre-paint inline script receives them through `define:vars`.
- A component file takes its directory as a name prefix (`navigation/navigation-header.astro`); a custom element name is chosen for readability instead (`navigation-site.ts` defines `<site-navigation>`), so the two need not match.

## Styling

- `md:`, `lg:` and `xl:` (and `@variant md` and up in a stylesheet) measure the atlas pane, not the viewport (redefined in `main.css`), so content lays out the same in the split as on a regular page that wide; outside `.main-pane` they match nothing. `sm:` stays on the viewport, since the pane only differs from the viewport in the split, where it is at least 40rem wide. Layout that depends on the viewport itself (`atlas.css`) writes raw media queries.

## Map package

Read `packages/react-map-component/AGENTS.md` before editing the map package or `src/lib/atlas`.

## Content subrepo

`packages/content` is a separate repository with its own always-on rules covering MDX formatting, frontmatter schemas, and prose style. Read `packages/content/AGENTS.md` before writing or editing anything under that directory. For sustained content work, open `packages/content` as its own project so those rules load automatically.
