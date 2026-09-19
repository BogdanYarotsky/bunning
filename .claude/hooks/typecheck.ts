// PostToolUse hook: typecheck the project with TypeScript 7 after Claude edits a TS/JS file.
// tsgo's LSP only pulls diagnostics and Claude Code only consumes pushed ones, so this
// hook is what feeds type errors back to Claude. Exit 2 = stderr is shown to Claude.
import { $ } from "bun";

const MAX_LINES = 40;

const input = await Bun.stdin.json().catch(() => ({}));
const filePath: string | undefined = input?.tool_input?.file_path;
if (!filePath || !/\.[cm]?[jt]sx?$/.test(filePath)) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const result = await $`bun x tsc --noEmit --pretty false`.cwd(cwd).quiet().nothrow();
if (result.exitCode === 0) process.exit(0);

const lines = result.stdout.toString().trim().split("\n");
const shown = lines.slice(0, MAX_LINES).join("\n");
const more = lines.length > MAX_LINES ? `\n… ${lines.length - MAX_LINES} more lines` : "";
console.error(`tsc found type errors after editing ${filePath}:\n${shown}${more}`);
process.exit(2);
