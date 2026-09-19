@AGENTS.md

## Claude Code

- Code intelligence: the project-local `ts7-lsp` plugin (`claude-plugins/ts7-lsp`) runs `tsc --lsp --stdio`. For "where is X used/defined" and type questions, prefer the LSP tool (findReferences, goToDefinition, hover, documentSymbol) over grep.
- Feedback loop: tsgo's LSP doesn't push diagnostics, so a PostToolUse hook (`.claude/hooks/check.ts`) runs after each Edit/Write: it formats the edited file with oxfmt, and for TS/JS files runs `oxlint --format agent` over the project and reports lint + type errors back. Fix them before moving on; the file on disk may have been reformatted since your edit. It also reports files oxfmt can't parse (e.g. malformed JSON).
