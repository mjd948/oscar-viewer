# Contributing to ORNL/oscar-viewer

`ORNL/oscar-viewer` is the web UI submodule (`web/oscar-viewer`) of [`ORNL/oscar`](https://github.com/ORNL/oscar).

## Fork & Pull Request Workflow

1. Fork [`ORNL/oscar-viewer`](https://github.com/ORNL/oscar-viewer) to your GitHub account or organization.
2. Create a feature or bugfix branch from `main`.
3. Follow the architectural and UI invariants in [`AGENTS.md`](AGENTS.md), especially:
   - **Pagination-Scope & Aggregate-Truth:** Never compute multi-page selection counts, bulk-action target sets, badge counts, or summary chips from only the current rendered page; scope strictly to the active filter/mask set via O(1) `/observations/count` or the full filtered set, and keep client-side sorting/filtering disabled on server-paginated grids (`sortingMode="server"` / omit client `GridToolbarFilterButton`).
   - **Accessible Overflow Tabs (`<OverflowTabs>`):** Use the shared [`<OverflowTabs>`](src/app/_components/common/OverflowTabs.tsx) component (`⋯` popover overflow menu outside `role="tablist"`) for all multi-tab strips rather than horizontal-scrolling tab bars.
   - **4-Locale Parity (`en`, `es`, `fr`, `el`):** Keep `src/locales/{en,es,fr,el}.json` and built-in diagnostic rule/parameter/unit translations ([`DiagnosticsRuleTranslations.ts`](src/lib/data/oscar/DiagnosticsRuleTranslations.ts)) complete across all 4 locales with multi-line label wrapping.
   - **Component Maintainability:** Extract new domain panels and non-trivial state machines into focused hooks or subcomponents rather than expanding large composite files (`EventTable.tsx`, `RuntimeExtensionsManager.tsx`).
4. Run `npm ci`, `npm run audit:dependencies`, `npm run validate:locales`, `npm run lint`, `npm run test:component`, and `npm run build` on Node.js 22.12+ (even-numbered LTS/current line).
5. Open a Pull Request targeting `ORNL/oscar-viewer:main`. All changes require code-owner review and passing CI checks before merge.
