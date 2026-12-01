# Contributing

Contributions are welcome. This project follows an empirical, specification-driven engineering workflow grounded in `docs/prd.md` and `docs/zed_agy_acp.md`.

## Development Workflow

1. **Fork & Branch:** Create a focused branch from `main` for a single bugfix or feature.
2. **Environment Setup:**
   ```bash
   pnpm install
   ```
3. **Code Standards:**
   - **TypeScript:** Strict mode (`NodeNext` ESM). Avoid `any` and non-null assertions where possible.
   - **Formatting & Linting:** Managed by Biome (`biome.json`). Run `pnpm run lint:fix` before committing.
   - **Zero-Hardcoding:** Externalize operational parameters into `src/config.ts` with Zod validation.
   - **Documentation:** Keep TSDoc contract annotations (`@purpose`, `@rationale`, `@invariants`) accurate on modified modules.
4. **Verification Gatekeepers:**
   All pull requests must pass the following checks with exit code `0`:
   ```bash
   pnpm run typecheck
   pnpm run lint
   pnpm run test
   ```
5. **Testing:**
   - Place unit tests in `tests/unit/` and integration tests in `tests/integration/`.
   - Assert failure paths, boundary conditions, and security invariants—not just happy paths.

## Pull Request Guidelines

- Reference the relevant section of `docs/prd.md` or `docs/zed_agy_acp.md` when modifying protocol or routing behavior.
- Keep diffs surgical and scoped to the task.
- Do not include personal credentials, local paths, or debug artifacts.
