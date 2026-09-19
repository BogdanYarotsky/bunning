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
bun run check   # typecheck + tests, the same gate CI will run
```

Built with [Bun](https://bun.com) and TypeScript 7.
