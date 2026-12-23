# just pixel things

A small browser-based pixel shape editor: draw, layer, and move pixel-art shapes on a pan-and-zoom canvas. `just pixel things` is the successor to `just-a-pixel-generator` and runs at [https://pixel.ruxera.com](https://pixel.ruxera.com).

Everything happens locally in your browser. Shapes and view state are saved to `localStorage`; nothing is uploaded anywhere.

## Features

- **Shapes**: ellipse, crescent, and box, each with width and height (in pixels), a hex color, and opacity.
- **Layers**: select a layer, delete it, and drag layers to reorder their stacking order.
- **Canvas**: pan with `Space` + drag or a two-finger scroll; zoom with the mouse wheel, pinch, or double-click. `Reset view` fits the canvas to all shapes.
- **Snapping**: shapes snap to alignment guides when their centers line up with another shape while dragging.
- **Persistence**: the workspace (shapes, zoom, offset, and panel state) is automatically saved in your browser under `pixel-shape-workspace` (version 1).

## Prerequisites

- [Bun](https://bun.sh) `1.4.2` (pinned in `package.json`).
- A `NODE_AUTH_TOKEN` environment variable with `read:packages` scope, so Bun can install `@irshadnazree/just-things-ui` from GitHub Packages. Export it before installing (for example `export NODE_AUTH_TOKEN="$(gh auth token)"` after `gh auth refresh -s read:packages`).
- The `cf` CLI (installed as a dev dependency) for builds and deployments.

## Development

```bash
bun install
bun run dev
```

The dev server runs at `http://localhost:5504`.

## Scripts

| Command                           | What it does                                                   |
| --------------------------------- | -------------------------------------------------------------- |
| `bun run dev`                     | Vite dev server on port `5504`                                 |
| `bun run lint` / `lint:fix`       | Lint with `oxlint`                                             |
| `bun run format` / `format:check` | Format or verify formatting with `oxfmt`                       |
| `bun run typecheck`               | Type-check with `tsc -b`                                       |
| `bun run test`                    | Run Vitest (`happy-dom`)                                       |
| `bun run check`                   | Lint, format check, typecheck, and test                        |
| `bun run fix`                     | Auto-fix lint and formatting                                   |
| `bun run build`                   | Build for production with `cf build`                           |
| `bun run preview`                 | Preview the production build with `vite preview`               |
| `bun run deploy`                  | Build and deploy by hand; pushes to `main` deploy on their own |

## Project layout

```text
src/
├── features/
│   ├── editor/        # canvas, controls, layers, store, geometry, persistence
│   └── not-found/     # 404 page
├── shared/
│   ├── components/    # header, settings dock, layout controls
│   └── lib/           # router helpers
├── index.css          # plain CSS using --jt-* tokens
└── main.tsx
```

Generic UI controls come from `@irshadnazree/just-things-ui` (Signal Index theme). No Tailwind, no inline styles beyond CSS custom properties.
