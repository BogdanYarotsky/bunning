@AGENTS.md

## Claude Code

- Code intelligence: the project-local `ts7-lsp` plugin (`claude-plugins/ts7-lsp`) runs TypeScript 7's `tsc --lsp --stdio` through `bun x --bun --no-install`. Run `bun install` first to provide the project dependencies. For "where is X used/defined" and type questions, prefer the LSP tool (findReferences, goToDefinition, hover, documentSymbol) over grep. The edit hook and `bun run check` provide lint and TypeScript compiler diagnostics.
- Existing plugin installations: from this repository, run `claude plugin update ts7-lsp@bunning --scope project` to update to 0.1.1, then restart Claude Code.
- Feedback loop: after each Edit/Write, a hook (`.claude/hooks/check.ts`) formats the edited file, applies oxlint's safe fixes to it, and reports the remaining lint, type and parse errors from the whole project. Fix them before moving on, and expect the file on disk to differ from what you wrote; the hook says so when it changed more than formatting.
