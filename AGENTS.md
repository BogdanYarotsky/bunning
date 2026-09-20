# bunning: a conveyor belt for AI-built CLIs

**The product is the process, not the CLI.** `bunning` is a deliberately small Bun + TypeScript CLI used as a test bed for building CLI apps with LLMs. The goal is a pipeline where everything deterministic (types, tests, conventions, the CLI contract) is strict and frictionless, so non-deterministic LLM output is shaped and verified on its way to `main`. The `greet` command is a placeholder; the tooling around it is what matters.

## Principles

- **Enforce with tools, not prose.** If a rule matters, make a check fail (oxlint, tests). Prefer adding a gate over adding an instruction to this file.
- **Never loosen a gate to get green.** No `any`, `@ts-ignore`/`@ts-expect-error`, `.skip`/`.only`/`.todo`, `oxlint-disable` comments, or relaxed config (`tsconfig.json`, `.oxlintrc.json`) to make a check pass. Fix the code, or stop and ask.
- **Strict by default.** When choosing between strict and lenient (TS flags, parsers, validation), choose strict.
- **One command is the gate.** `bun run check` is it, and the pre-commit hook (`.githooks/pre-commit`) runs exactly that — no second definition of "green" to drift. This template ships no CI config on purpose: pick your own forge and have it run `bun run check`.
- **Boring, uniform conventions.** Every command looks the same, so humans and LLMs can pattern-match instead of inventing.
- **The CLI contract is explicit and tested.** Commands, flags, output and exit codes are an API; changes to them are deliberate and visible in tests.

## Workflow

- Before calling any change done: `bun run check` must pass. It runs `oxfmt --check`, then `oxlint` (lint + type-aware rules + full TypeScript type-check), then `lint:suppressions` (rejects `oxlint-disable`/`eslint-disable` comments, which oxlint itself would honour), then `bun test` with `CI=true` (which makes Bun reject `.only`).
- Formatting is never hand-tuned: run `bun run fmt` (the Claude Code hook also formats each edited file, and applies oxlint's safe fixes to it). `bun run lint:fix` applies safe lint fixes across the project.
- `oxlint --fix` is not format-preserving — `import/no-duplicates` merges imports into `{ a,b,c }` and can blow past the print width — so anything that runs it must re-run `oxfmt` afterwards. `bun run check` catches this; the edit hook does it inline.
- Don't pass `--format` to `oxlint`: it detects agent environments (`CLAUDECODE`, `CODEX_SANDBOX`, `CURSOR_AGENT`, ...) and emits one line per diagnostic there, while keeping code frames and a summary for a human terminal and for CI. Pinning a format loses one side of that.
- New behavior comes with tests. Bug fixes come with a test that failed before the fix.

## Conventions

- CLI framework: Commander. Always import from `@commander-js/extra-typings` (never `commander`, which lint rejects) so options and arguments are typed.
- One command per file in `src/commands/<name>.ts`, exported as a factory (`export const fooCommand = () => new Command("foo")...`) and registered in `createProgram()` in `src/cli.ts`. Factories, not shared instances: Commander keeps parsed state on the instance.
- Validate input with custom parsers that throw `InvalidArgumentError`, and enums with `new Option(...).choices([...] as const)`.
- Every command's help ends with an `Examples:` section (`.addHelpText("after", ...)`).
- Tests use the `run()` helper in `src/cli.test.ts` (it uses `exitOverride()` + `configureOutput()`, so nothing calls `process.exit`).
- Import test functions from `bun:test`; don't rely on globals (they aren't typed, on purpose — see Known gaps). Every test must reach at least one matcher: `expect.hasAssertions()` runs before each one, so a test that asserts nothing fails.
- Don't use `.concurrent`, and don't run `bun test --concurrent`: the assertion preload calls `expect.hasAssertions()` from a `beforeEach`, which Bun 1.4.2 rejects once two concurrent tests overlap — and it then fails every overlapping test, including the ones that do assert. Tests holding process-global state (`console` spies, `process.exitCode`/`cwd`/`env`) race too. To speed a large suite up use `bun test --parallel`, which spreads _files_ across workers.

## CLI contract (target; not all implemented yet)

- stdout carries data; stderr carries diagnostics, progress and errors.
- `--json` gives machine-readable output for any command that returns data.
- Never prompt when stdin is not a TTY; every prompt has a flag equivalent.
- Meaningful exit codes; error messages say how to fix the problem.
- No color, spinners or other TTY-only output when not on a TTY; respect `NO_COLOR`.

## Roadmap

Next: contract tests (help/output snapshots) → releases (`bun build --compile` binaries).

## Known gaps (not enforced by tools; follow them anyway)

- oxlint's jest plugin doesn't recognise `bun:test` imports, so `valid-expect`, `expect-expect` and `no-focused-tests` see nothing here. The plugin is off: turning it on would mean switching to Bun's test globals, which declares `test`/`expect`/`jest` in _every_ file — production code could then call `expect()` and pass the gate. Explicit imports stay.
- `expect.hasAssertions()` (src/test-preload.ts, wired up by bunfig.toml) covers the worst of that: a matcher-less `expect(value)`, a test with no assertion, and an assertion in a branch never entered all fail. It's a minimum, not a contract — one matcher satisfies it, including one in a `beforeEach` of your own.
- `no-restricted-properties` only matches `Identifier.property`, so `test.each([...]).skip(...)` and aliases slip past it. It's deliberately shallow: it buys a fast signal from the edit hook, and the runtime catches what matters — `CI=true` fails on `.only` however it's written, and skips show in the test summary.

## Bun

Use Bun, not Node.js: `bun <file>`, `bun test`, `bun install`, `bun run <script>`, `bunx <pkg>`; Bun loads `.env` itself (no dotenv). Bun is pinned by `packageManager` in package.json; keep `@types/bun` at the same version. API docs: `node_modules/bun-types/docs/**.mdx`.

## TypeScript 7, oxlint, oxfmt

- TypeScript is 7.x (native Go compiler). There is no `tsserver.js` or JS compiler API; don't add tools that need them (e.g. `typescript-language-server`, typescript-eslint).
- Type-checking runs inside oxlint, not as a separate `tsc` step: `.oxlintrc.json` sets `typeAware` + `typeCheck`, so `bun run lint` reports TypeScript errors (as `typescript(TSxxxx)`) alongside lint results, using `tsconfig.json`. This is powered by `oxlint-tsgolint`, which embeds typescript-go and is versioned `7.<minor>.<patch><n>` to track TypeScript 7; keep its major.minor in step with `typescript` when upgrading. `tsc` itself is installed for one reason only — the `ts7-lsp` plugin (~26MB of `@typescript/typescript-*`); drop the plugin and the `typescript` devDependency goes with it.
- Lint config lives in `.oxlintrc.json` (correctness/suspicious/perf/pedantic as errors, plus project rules enforcing the principles above). Format config lives in `.oxfmtrc.json`.
- A plugin earns its place only if it owns rules in an _enabled_ category. The `node` plugin does not: all 11 of its rules sit in `restriction`/`style`, which this config leaves off, and most target CommonJS (`require`, `exports`, error-first callbacks) that `"type": "module"` rules out anyway. It was dropped once and came back in a "stricter" sweep — before adding a plugin, write a file that violates it and confirm oxlint reports it.
- `tsconfig.json` lists dot-directories that hold TypeScript in `include` (the `**` glob skips them); otherwise those files are linted without its compiler settings. `bunx tsc --showConfig` shows which files are in the program.
