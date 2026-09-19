// PostToolUse hook: after Claude edits a file, format it with oxfmt and, for TS/JS files,
// run oxlint (lint + type-aware rules + TypeScript 7 type-check via oxlint-tsgolint).
// tsgo's LSP only pulls diagnostics and Claude Code only consumes pushed ones, so this
// hook is what feeds lint and type errors back to Claude. Exit 2 = stderr is shown to Claude.
import { $ } from "bun";

const MAX_LINES = 40;

function editedFilePath(input: unknown): string | undefined {
  if (typeof input !== "object" || input === null || !("tool_input" in input)) return undefined;
  const toolInput: unknown = input.tool_input;
  if (typeof toolInput !== "object" || toolInput === null || !("file_path" in toolInput)) {
    return undefined;
  }
  return typeof toolInput.file_path === "string" ? toolInput.file_path : undefined;
}

const input: unknown = await Bun.stdin.json().catch(() => null);
const filePath = editedFilePath(input);
if (filePath === undefined) process.exit(0);

const cwd = process.env["CLAUDE_PROJECT_DIR"] ?? process.cwd();

// Formatting is deterministic, so apply it rather than report it. Unsupported or ignored
// files are skipped silently; a failure means the file doesn't parse (e.g. malformed JSON).
const fmt = await $`./node_modules/.bin/oxfmt --no-error-on-unmatched-pattern ${filePath}`
  .cwd(cwd)
  .quiet()
  .nothrow();
if (fmt.exitCode !== 0) {
  console.error(
    `oxfmt couldn't format ${filePath}:\n${fmt.stdout.toString()}${fmt.stderr.toString()}`,
  );
  process.exit(2);
}

if (!/\.[cm]?[jt]sx?$/u.test(filePath)) process.exit(0);

// Lint the whole project: a type change in one file can break another.
const result = await $`./node_modules/.bin/oxlint --format agent`.cwd(cwd).quiet().nothrow();
if (result.exitCode === 0) process.exit(0);

// Include stderr: startup failures (e.g. a missing binary, a bad flag) print only there.
const lines = [result.stdout, result.stderr]
  .map((output) => output.toString().trim())
  .filter((output) => output !== "")
  .join("\n")
  .split("\n");
const shown = lines.slice(0, MAX_LINES).join("\n");
const more = lines.length > MAX_LINES ? `\n… ${lines.length - MAX_LINES} more lines` : "";
console.error(`oxlint found problems after editing ${filePath}:\n${shown}${more}`);
process.exit(2);
