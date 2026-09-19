---
description: Use Bun instead of Node.js, npm, pnpm, or vite.
globs: "*.ts, *.tsx, *.html, *.css, *.js, *.jsx, package.json"
alwaysApply: false
---

# bunning: a conveyor belt for AI-built CLIs

**The product is the process, not the CLI.** `bunning` is a deliberately small Bun + TypeScript CLI used as a test bed for building CLI apps with LLMs. The goal is a pipeline where everything deterministic (types, tests, conventions, CI, the CLI contract) is strict and frictionless, so non-deterministic LLM output is shaped and verified on its way to `main`. The `greet` command is a placeholder; the tooling around it is what matters.

## Principles

- **Enforce with tools, not prose.** If a rule matters, make a check fail (oxlint, tests, CI). Prefer adding a gate over adding an instruction to this file.
- **Never loosen a gate to get green.** No `any`, `@ts-ignore`/`@ts-expect-error`, `.skip`/`.only`/`.todo`, `oxlint-disable` comments, or relaxed config (`tsconfig.json`, `.oxlintrc.json`) to make a check pass. Fix the code, or stop and ask.
- **Strict by default.** When choosing between strict and lenient (TS flags, parsers, validation), choose strict.
- **One command locally = CI.** `bun run check` is the gate. CI runs the same thing, so if it passes locally it passes in CI.
- **Boring, uniform conventions.** Every command looks the same, so humans and LLMs can pattern-match instead of inventing.
- **The CLI contract is explicit and tested.** Commands, flags, output and exit codes are an API; changes to them are deliberate and visible in tests.

## Workflow

- Before calling any change done: `bun run check` must pass. It runs `oxfmt --check`, then `oxlint` (lint + type-aware rules + full TypeScript type-check), then `bun test`.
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

~~Strict TS/Bun config~~ → ~~lint/format (oxlint + oxfmt)~~ → CI (GitHub Actions running `bun run check`) → contract tests (help/output snapshots) → releases (`bun build --compile` binaries).

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## TypeScript 7, oxlint, oxfmt + Claude Code

- TypeScript is 7.x (native Go compiler). There is no `tsserver.js` or JS compiler API; don't add tools that need them (e.g. `typescript-language-server`, typescript-eslint).
- Type-checking runs inside oxlint, not as a separate `tsc` step: `.oxlintrc.json` sets `typeAware` + `typeCheck`, so `bun run lint` reports TypeScript errors (as `typescript(TSxxxx)`) alongside lint results, using `tsconfig.json`. This is powered by `oxlint-tsgolint`, which embeds typescript-go and is versioned `7.<minor>.<patch><n>` to track TypeScript 7; keep its major.minor in step with `typescript` when upgrading. `tsc` itself is still installed for the LSP.
- Lint config lives in `.oxlintrc.json` (correctness/suspicious/perf/pedantic as errors, plus project rules enforcing the principles above). Format config lives in `.oxfmtrc.json`.
- Code intelligence: the project-local `ts7-lsp` plugin (`claude-plugins/ts7-lsp`) runs `tsc --lsp --stdio`. For "where is X used/defined" and type questions, prefer the LSP tool (findReferences, goToDefinition, hover, documentSymbol) over grep.
- Feedback loop: tsgo's LSP doesn't push diagnostics, so a PostToolUse hook (`.claude/hooks/check.ts`) runs after each Edit/Write: it formats the edited file with oxfmt, and for TS/JS files runs `oxlint --format agent` over the project and reports lint + type errors back. Fix them before moving on; the file on disk may have been reformatted since your edit.
