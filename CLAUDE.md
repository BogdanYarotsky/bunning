@AGENTS.md

## Claude Code

- Code intelligence: the project-local `ts7-lsp` plugin (`claude-plugins/ts7-lsp`) runs `tsc --lsp --stdio`. For "where is X used/defined" and type questions, prefer the LSP tool (findReferences, goToDefinition, hover, documentSymbol) over grep.
- Feedback loop: after each Edit/Write, a hook (`.claude/hooks/check.ts`) formats the edited file and reports lint, type and parse errors. Fix them before moving on, and expect the file on disk to have been reformatted since your edit.
