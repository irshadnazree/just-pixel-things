# Working on the code

`just pixel things` is a local-only pixel shape editor built with Bun 1.4.2, Vite 8, React 19, TypeScript 7, `@irshadnazree/just-things-ui` (Signal Index default theme, no `data-jt-palette` attribute on `<html>`), and a Cloudflare Workers static-assets Worker (`just-pixel-things`) deployed with the `cf` CLI.

## Commands

- `bun run dev` — Vite dev server on port `5504`
- `bun run lint` / `bun run lint:fix` — `oxlint .` (`@cloudflare/oxlint-config` + `@interfere/landmines` + `@shadcn/lint` + `jsx-a11y`)
- `bun run format:check` / `bun run format` — `oxfmt`
- `bun run typecheck` — `tsc -b`
- `bun run test` — `vitest run` (`happy-dom` environment)
- `bun run build` — `tsc -b && cf build --mode production`
- `bun run check` — lint + format check + typecheck + test
- `bun run fix` — `lint:fix` then `format`
- `bun run preview` — `vite preview` of the production build
- `bun run deploy` — build then `cf deploy --prebuilt --mode production` (manual fallback, only when explicitly requested; pushes to `main` deploy automatically)

## Architecture

- Feature-first layout: `src/features/editor/` (canvas, controls, shapes, store, geometry, persistence, interaction hooks) and `src/features/not-found/`; shared helpers and layout components in `src/shared/{components,lib}/`.
- Dependency direction: `features/*` → `shared/`; `shared/` never imports features. Features never import each other.
- Every generic UI control comes from `@irshadnazree/just-things-ui` (`Button`, `Field`, `NumberField`, `ColorField`, `Slider`, `SegmentedControl`, `Tag`, `EmptyState`, `Tooltip`, `ThemeToggle`, `AppHeader`, `Surface`, `Glass`, `Sheet`, etc.). Do not build local inputs, buttons, dialogs, or restyle kit internals. Domain-only pieces (pixel canvas, shape renderer, grid overlay, snapping guides) live in `src/features/editor/components/`.
- Styling: plain CSS in `src/index.css` using `--jt-*` tokens. No Tailwind.
- Use JSDoc `/** ... */` on exports. `landmines/no-comments: 'error'` forbids casual `//` comments; only `// WARNING:` for genuine footguns.
- `shadcn/no-inline-styles: 'error'`: never put standard CSS properties or static colors in JSX `style={{}}`. Pass CSS custom properties only (e.g. `style={{ '--canvas-x': `${x}px` } as CSSProperties}`) and consume them in `src/index.css`.
- `'no-console': ['error', { allow: ['error', 'warn'] }]`: never leave `console.log`.
- Tests use real modules, real Zustand store state, and real `localStorage` in `happy-dom`. `landmines/no-test-doubles` forbids mocks, stubs, spies, and fake timers; co-locate tests in `__tests__/` next to the source.

## Decisions

- Domain: `pixel.ruxera.com` (Cloudflare Worker `just-pixel-things`, static assets via `cf` CLI, `assets.notFoundHandling: '404-page'` serving `404.html`).
- Auto-deploy: Cloudflare Workers Builds deploys every push to `main` (previews off). It installs the private UI kit with the `NODE_AUTH_TOKEN` build secret, a `read:packages`-only GitHub token that expires 2027-01-22; builds fail at install once it lapses. `cf builds workers get` needs the Worker's script tag, and reports "not found" for its name.
- Theme: Signal Index (default `just-things-ui` theme, no `data-jt-palette` on `<html>`), `theme-color: #1845cd`, persisted under `localStorage` key `jt-theme`.
- Rendering: pure Canvas 2D and DOM overlays. COOP/COEP headers are intentionally omitted — no WebCodecs and no `SharedArrayBuffer` are used.
- Persistence: workspace is stored only in the browser under `localStorage` (debounced, version `1`). Nothing is uploaded.
- Private registry: installing `@irshadnazree/just-things-ui` from GitHub Packages requires `NODE_AUTH_TOKEN` with `read:packages` scope (see `.npmrc`).

## Landmines

- **WARNING: NEVER rename or break the `localStorage` key `'pixel-shape-workspace'` or its version `1` payload shape.** Existing users on `pixel.ruxera.com` depend on it; changing the key or dropping fields silently loses their saved shapes. `loadWorkspace` / `saveWorkspace` keep it as a documented, fixture-tested contract.
- **WARNING: keep the color control (`ColorField`) at `format="hex"` with `alpha={false}`.** The version-1 workspace stores colors as 6-digit `#RRGGBB` strings; switching formats or enabling alpha breaks compatibility with saved data.
