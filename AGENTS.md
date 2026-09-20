# bunning: a conveyor belt for AI-built CLIs

**The product is the process, not the CLI.** `bunning` is a deliberately small Bun + TypeScript CLI used as a test bed for building CLI apps with LLMs. The goal is a pipeline where everything deterministic (types, tests, conventions, CI, the CLI contract) is strict and frictionless, so non-deterministic LLM output is shaped and verified on its way to `main`. The `greet` command is a placeholder; the tooling around it is what matters.

## Principles

- **Enforce with tools, not prose.** If a rule matters, make a check fail (oxlint, tests, CI). Prefer adding a gate over adding an instruction to this file.
- **Never loosen a gate to get green.** No `any`, `@ts-ignore`/`@ts-expect-error`, `.skip`/`.only`/`.todo`, `oxlint-disable` comments, or relaxed config (`tsconfig.json`, `.oxlintrc.json`) to make a check pass. Fix the code, or stop and ask.
- **Strict by default.** When choosing between strict and lenient (TS flags, parsers, validation), choose strict.
- **One command locally = CI.** `bun run check` is the gate. CI (`.github/workflows/check.yml`) and the pre-commit hook run the same thing, so if it passes locally it passes in CI.
- **Boring, uniform conventions.** Every command looks the same, so humans and LLMs can pattern-match instead of inventing.
- **The CLI contract is explicit and tested.** Commands, flags, output and exit codes are an API; changes to them are deliberate and visible in tests.

## Workflow

- Before calling any change done: `bun run check` must pass. It runs `oxfmt --check`, then `oxlint` (lint + type-aware rules + full TypeScript type-check), then `lint:suppressions` (rejects `oxlint-disable`/`eslint-disable` comments, which oxlint itself would honour), then `bun test` with `CI=true` (which makes Bun reject `.only`).
- Formatting is never hand-tuned: run `bun run fmt` (the Claude Code hook also formats each edited file). `bun run lint:fix` applies safe lint fixes.
- New behavior comes with tests. Bug fixes come with a test that failed before the fix.

## Conventions

- CLI framework: Commander. Always import from `@commander-js/extra-typings` (never `commander`, which lint rejects) so options and arguments are typed.
- One command per file in `src/commands/<name>.ts`, exported as a factory (`export const fooCommand = () => new Command("foo")...`) and registered in `createProgram()` in `src/cli.ts`. Factories, not shared instances: Commander keeps parsed state on the instance.
- Validate input with custom parsers that throw `InvalidArgumentError`, and enums with `new Option(...).choices([...] as const)`.
- Every command's help ends with an `Examples:` section (`.addHelpText("after", ...)`).
- Tests use the `run()` helper in `src/cli.test.ts` (it uses `exitOverride()` + `configureOutput()`, so nothing calls `process.exit`).

## CLI contract (target; not all implemented yet)

- stdout carries data; stderr carries diagnostics, progress and errors.
- `--json` gives machine-readable output for any command that returns data.
- Never prompt when stdin is not a TTY; every prompt has a flag equivalent.
- Meaningful exit codes; error messages say how to fix the problem.
- No color, spinners or other TTY-only output when not on a TTY; respect `NO_COLOR`.

## Roadmap

Next: contract tests (help/output snapshots) → releases (`bun build --compile` binaries).

## Known gaps (not enforced by tools; follow them anyway)

- oxlint's jest plugin (`valid-expect`, `expect-expect`, `no-conditional-expect`) doesn't recognise `bun:test` imports, so none of its rules apply. Enabling them would mean dropping the imports for Bun's test globals and banning `bun:test`, which fights every LLM's default; tests stay idiomatic instead. Revisit if oxlint ships the jest `globalPackage` setting (oxc#23290).
- Consequently, `expect(value)` without a matcher asserts nothing and still passes, and a test with no assertion at all passes too.
- The `.skip`/`.only`/`.if`/... restrictions match the names `test`, `it` and `describe`; importing them under another name, or aliasing them (`const t = test`), bypasses them.

## Bun

Use Bun, not Node.js: `bun <file>`, `bun test`, `bun install`, `bun run <script>`, `bunx <pkg>`; Bun loads `.env` itself (no dotenv). Bun is pinned by `packageManager` in package.json (CI installs that version); keep `@types/bun` at the same version. API docs: `node_modules/bun-types/docs/**.mdx`.

## TypeScript 7, oxlint, oxfmt

- TypeScript is 7.x (native Go compiler). There is no `tsserver.js` or JS compiler API; don't add tools that need them (e.g. `typescript-language-server`, typescript-eslint).
- Type-checking runs inside oxlint, not as a separate `tsc` step: `.oxlintrc.json` sets `typeAware` + `typeCheck`, so `bun run lint` reports TypeScript errors (as `typescript(TSxxxx)`) alongside lint results, using `tsconfig.json`. This is powered by `oxlint-tsgolint`, which embeds typescript-go and is versioned `7.<minor>.<patch><n>` to track TypeScript 7; keep its major.minor in step with `typescript` when upgrading. `tsc` itself is still installed for the LSP.
- Lint config lives in `.oxlintrc.json` (correctness/suspicious/perf/pedantic as errors, plus project rules enforcing the principles above). Format config lives in `.oxfmtrc.json`.
- `tsconfig.json` lists dot-directories that hold TypeScript in `include` (the `**` glob skips them); otherwise those files are linted without its compiler settings. `bunx tsc --showConfig` shows which files are in the program.
