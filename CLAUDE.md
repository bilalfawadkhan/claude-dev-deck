# Dev Deck for Claude Code

Elgato Stream Deck plugin (TypeScript, `@elgato/streamdeck` 3.0.7, SDKVersion 3, Node 24, ESM, rollup).

**Read `SPEC.md` first.** It holds every agreed design decision. Don't change the theme, colours or key layout without asking. Reference images are in `docs/design/`.

## Commands

- `npm run build` bundles to `io.github.bilalfawadkhan.claude-dev-deck.sdPlugin/bin`.
- `npm run watch` rebuilds and restarts the plugin in Stream Deck. Run `streamdeck link io.github.bilalfawadkhan.claude-dev-deck.sdPlugin` once first.
- `npm run typecheck`, `npm test` (node:test, `test/*.test.mjs`).
- `npm run build && npm run test:e2e` runs the plugin against a fake Stream Deck and saves key images to `test/out/`. Look at them after visual changes.
- `npm run images` regenerates the PNGs in `imgs/` from the renderer.
- `npm run pack` validates and builds `dist/claude-dev-deck.streamDeckPlugin`.

## Layout

- `src/plugin.ts` registers the actions.
- `src/actions/` holds the actions. `live-action.ts` is the redraw base and `claude.ts` holds the Claude keys. Every key only shows status: none presses keys in another app or runs a command.
- `src/lib/render.ts` draws the SVG key art. All key images come from here.
- `src/lib/claude-monitor.ts` watches the hook session files.
- `hooks/` holds hook scripts and installers. They run outside the plugin, have no dependencies, never print, and always exit 0.

## Rules

- Key art is SVG with gradients only (no SVG filters) at 144x144.
- Every new action needs a manifest entry, a PNG icon, and a property inspector if it has settings.
- Hook installers must merge into the user's existing config and keep a backup.
- Work through SPEC.md section 6 (build order) in order. Commit after each step once typecheck, tests and e2e pass.
- Always update the plugin requirements and open issues in the "Knowledge Base" folder after every change.
