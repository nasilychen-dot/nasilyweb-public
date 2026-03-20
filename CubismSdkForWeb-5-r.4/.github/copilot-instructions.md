<!-- Copilot instructions for Live2D Cubism Web SDK (focused, actionable) -->
# Copilot / AI assistant guide for this repository

Purpose: help an AI coding agent be immediately productive in the Cubism Web SDK repository.

Key points (high level)
- **Big picture**: This repo contains three cooperating parts: `Core/` (native Cubism Core runtime files you must provide), `Framework/` (TypeScript library that wraps core functionality and implements rendering, motion, physics, etc.), and `Samples/TypeScript/` (sample apps using the Framework and Core). Changes to `Framework/src/**` affect the public API and consumers; Samples exercise real runtime usage.
- **Core dependency**: The Core library is external — copy official Cubism Core files into `Core/` (see README). `Framework/tsconfig.json` includes `../Core/*.ts` so the Framework expects core type shims/declarations.

Where to look (examples)
- Rendering: `Framework/src/rendering/cubismrenderer_webgl.ts` — change here to affect WebGL drawing pipeline.
- Model handling: `Framework/src/model/cubismusermodel.ts` and `Framework/src/model/cubismmoc.ts` — lifecycle (load/update/destroy).
- Motion & blending: `Framework/src/motion/*` (e.g. `cubismmotion.ts`, `cubismmotionmanager.ts`).
- Utilities: `Framework/src/utils/` (json parsing, debug helpers).
- Samples entry / dev server: `Samples/TypeScript/Demo/package.json` (uses `vite`, `copy_resources.js`).

Build & test commands (concrete)
- Build framework: `cd Framework && npm install && npm run build` (runs `tsc`, outputs `Framework/dist`).
- Typecheck only: `cd Framework && npm run test` (runs `tsc --noEmit`).
- Lint: `cd Framework && npm run lint` / `npm run lint:fix` (eslint + prettier config present).
- Build demo: `cd Samples/TypeScript/Demo && npm install && npm run build`.
- Serve demo locally: `cd Samples/TypeScript/Demo && npm run serve` then open `http://localhost:5000`.
- You can run npm scripts from repo root with prefix: `npm --prefix Framework run build`.

Project-specific conventions & patterns
- The Framework is written in TypeScript with `declaration: true` in `tsconfig.json` — maintain stable public typings when changing exported APIs.
- `Framework/tsconfig.json` includes `../Core/*.ts`. Tests/typechecks rely on Core declarations; ensure Core types are present for local typechecking.
- Modules are organized by feature folder (effect, id, math, model, motion, physics, rendering, type, utils). Follow existing file placement and export style.
- Don’t change public API names (IDs/parameter names) without coordinating samples — models refer to parameter IDs by string constants under `Framework/src/id/`.

Integration & external dependencies
- Dev tools: Node.js (recommended v22/24), TypeScript 5.8.x, Vite used for samples demo. See `Framework/package.json` and `Samples/TypeScript/Demo/package.json` for exact scripts.
- Runtime dependency: Live2D Cubism Core (binary JS/WASM). The repo intentionally separates Core; updates to core must be copied into `Core/` as README instructs.

Debugging & editor support
- VS Code tasks and launch configs exist under `.vscode/` (use `F5` to debug sample with Chrome). Breakpoints in TS map to compiled JS using source maps.
- When changing build outputs, check `Framework/dist/` and `Samples/.../dist` after `npm run build`.

PR guidance for AI edits
- Keep changes minimal and localized: adjust a single module or small set of files, update `Framework/dist` only via `npm run build` (do not hand-edit `dist`).
- Run `npm --prefix Framework run test` and `npm --prefix Samples/TypeScript/Demo run test` locally before proposing changes.
- If touching public types or renderer behavior, include a small sample or unit-style demonstration in `Samples/TypeScript/Demo/` showing the change.

If you need more context
- Read `Framework/README.md` and top-level `README.md` for environment setup and expected Node versions.
- When in doubt about model files, inspect `Samples/Resources/Hiyori/*` (e.g. `.model3.json`, `.moc3`) to see how parameters/motions are referenced.

Questions for reviewer
- Which CI checks should run for PRs here (typecheck, lint, build the demo)? Add guidance if you want a default checklist.

End of copilot instructions.
