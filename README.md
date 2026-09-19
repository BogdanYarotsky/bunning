# bunning

A test bed for **building CLI apps with AI**. The CLI itself is intentionally tiny; the point is the process around it: strict TypeScript, tests, conventions, CI/CD and an explicit CLI contract. These are set up so that LLM-written code passes through deterministic checks before it lands.

Project goals, principles and conventions live in [AGENTS.md](AGENTS.md), which humans and agents (Codex, Cursor, and Claude Code via [CLAUDE.md](CLAUDE.md)) follow.

## Usage

```bash
bun install
bun run cli --help
bun run cli greet Ada --lang es
```

## Checks

```bash
bun run check   # oxfmt --check + oxlint (lint + type-check) + no suppression comments + tests; CI and the pre-commit hook run the same
bun run fmt     # format everything with oxfmt
bun run lint    # oxlint with type-aware rules and TypeScript 7 type-checking
```

Built with [Bun](https://bun.com), TypeScript 7, [oxlint](https://oxc.rs/docs/guide/usage/linter) (+ `oxlint-tsgolint`) and [oxfmt](https://oxc.rs/docs/guide/usage/formatter).
