@AGENTS.md

## Claude Code

- Code intelligence: the project-local `ts7-lsp` plugin (`claude-plugins/ts7-lsp`) runs `tsc --lsp --stdio` and `oxlint --lsp`. For "where is X used/defined" and type questions, prefer the LSP tool (findReferences, goToDefinition, hover, documentSymbol) over grep. oxlint's server pushes lint and type-aware diagnostics, but not TypeScript compiler errors — only `bun run check` and the edit hook see those.
- Feedback loop: after each Edit/Write, a hook (`.claude/hooks/check.ts`) formats the edited file, applies oxlint's safe fixes to it, and reports the remaining lint, type and parse errors from the whole project. Fix them before moving on, and expect the file on disk to differ from what you wrote; the hook says so when it changed more than formatting.
