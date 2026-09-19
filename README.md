# bunning

A test bed for **building CLI apps with AI**. The CLI itself is intentionally tiny; the point is the process around it: strict TypeScript, tests, conventions, CI/CD and an explicit CLI contract. These are set up so that LLM-written code passes through deterministic checks before it lands.

Project goals, principles and conventions live in [CLAUDE.md](CLAUDE.md), which both humans and agents follow.

## Usage

```bash
bun install
bun run cli --help
bun run cli greet Ada --lang es
```

## Checks

```bash
bun run check   # oxfmt --check + oxlint (lint + type-check) + tests, the same gate CI will run
bun run fmt     # format everything with oxfmt
bun run lint    # oxlint with type-aware rules and TypeScript 7 type-checking
```

Built with [Bun](https://bun.com), TypeScript 7, [oxlint](https://oxc.rs/docs/guide/usage/linter) (+ `oxlint-tsgolint`) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter).
