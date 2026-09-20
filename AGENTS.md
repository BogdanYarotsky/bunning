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
- Formatting is never hand-tuned: run `bun run fmt` (the Claude Code hook also formats each edited file, and applies oxlint's safe fixes to it). `bun run lint:fix` applies safe lint fixes across the project.
- Don't pass `--format` to `oxlint`: it detects agent environments (`CLAUDECODE`, `CODEX_SANDBOX`, `CURSOR_AGENT`, ...) and emits one line per diagnostic there, while keeping code frames and a summary for a human terminal and for CI. Pinning a format loses one side of that.
- New behavior comes with tests. Bug fixes come with a test that failed before the fix.

## Conventions

- CLI framework: Commander. Always import from `@commander-js/extra-typings` (never `commander`, which lint rejects) so options and arguments are typed.
- One command per file in `src/commands/<name>.ts`, exported as a factory (`export const fooCommand = () => new Command("foo")...`) and registered in `createProgram()` in `src/cli.ts`. Factories, not shared instances: Commander keeps parsed state on the instance.
- Validate input with custom parsers that throw `InvalidArgumentError`, and enums with `new Option(...).choices([...] as const)`.
- Every command's help ends with an `Examples:` section (`.addHelpText("after", ...)`).
- Tests use the `run()` helper in `src/cli.test.ts` (it uses `exitOverride()` + `configureOutput()`, so nothing calls `process.exit`).
- Import test functions from `bun:test`; don't rely on globals (they aren't typed, on purpose — see Known gaps). Every test must reach at least one matcher: `expect.hasAssertions()` runs before each one, so a test that asserts nothing fails.
- Don't use `.concurrent`: the assertion preload's `expect.hasAssertions()` is unsupported in concurrent tests on Bun 1.4.2. Tests that capture process-global state (`console` spies, `process.exitCode`/`cwd`/`env`) also race when run concurrently in one file. To speed a large suite up, use `bun test --parallel`, which spreads _files_ across workers and gives each a fresh global.

## CLI contract (target; not all implemented yet)

- stdout carries data; stderr carries diagnostics, progress and errors.
- `--json` gives machine-readable output for any command that returns data.
- Never prompt when stdin is not a TTY; every prompt has a flag equivalent.
- Meaningful exit codes; error messages say how to fix the problem.
- No color, spinners or other TTY-only output when not on a TTY; respect `NO_COLOR`.

## Roadmap

Next: contract tests (help/output snapshots) → releases (`bun build --compile` binaries).

## Known gaps (not enforced by tools; follow them anyway)

- oxlint's jest plugin mostly doesn't recognise `bun:test` imports: of the rules that matter here only `no-conditional-in-test` fires, while `valid-expect`, `expect-expect`, `no-conditional-expect` and `no-focused-tests` see nothing. Enabling the plugin would mean dropping the imports for Bun's test globals, which needs `bun-types/test-globals` in `tsconfig.json` — and that declares `test`, `expect`, `jest`, `xit`, ... in _every_ file, so production code could call `expect()` and pass the gate. Explicit imports also match the API oxlint will have to support, so they adapt to a fix instead of needing unwinding. Revisit if oxlint ships the jest `globalPackage` setting (oxc#23290).
- `expect.hasAssertions()` (src/test-preload.ts, wired up by bunfig.toml) covers the worst of what that leaves: a matcher-less `expect(value)`, a test with no assertion, and an assertion in a branch never entered all fail. It enforces a minimum, not a contract — one matcher satisfies it, so a passing assertion still hides a second one that never ran.
- `no-restricted-properties` only matches `Identifier.property`, so `.skip`/`.only`/`.todo` slip past it behind anything chained: `test.concurrent.skip(...)`, `test.each([...]).skip(...)`, or an alias (`const t = test; t.skip(...)`, or importing under another name). oxlint has no `no-restricted-syntax`, and banning the intermediates costs more than the gap is worth. The runtime catches what matters anyway: `CI=true` fails the run on `.only` however it's written, and a skipped test still shows as `1 skip` in the summary.

## Bun

Use Bun, not Node.js: `bun <file>`, `bun test`, `bun install`, `bun run <script>`, `bunx <pkg>`; Bun loads `.env` itself (no dotenv). Bun is pinned by `packageManager` in package.json (CI installs that version); keep `@types/bun` at the same version. API docs: `node_modules/bun-types/docs/**.mdx`.

## TypeScript 7, oxlint, oxfmt

- TypeScript is 7.x (native Go compiler). There is no `tsserver.js` or JS compiler API; don't add tools that need them (e.g. `typescript-language-server`, typescript-eslint).
- Type-checking runs inside oxlint, not as a separate `tsc` step: `.oxlintrc.json` sets `typeAware` + `typeCheck`, so `bun run lint` reports TypeScript errors (as `typescript(TSxxxx)`) alongside lint results, using `tsconfig.json`. This is powered by `oxlint-tsgolint`, which embeds typescript-go and is versioned `7.<minor>.<patch><n>` to track TypeScript 7; keep its major.minor in step with `typescript` when upgrading. `tsc` itself is still installed for the LSP.
- Lint config lives in `.oxlintrc.json` (correctness/suspicious/perf/pedantic as errors, plus project rules enforcing the principles above). Format config lives in `.oxfmtrc.json`.
- `tsconfig.json` lists dot-directories that hold TypeScript in `include` (the `**` glob skips them); otherwise those files are linted without its compiler settings. `bunx tsc --showConfig` shows which files are in the program.
