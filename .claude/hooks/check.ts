// PostToolUse hook: after Claude edits a file, format it with oxfmt, apply oxlint's safe
// fixes to it, then run oxlint over the project (lint + type-aware rules + TypeScript 7
// type-check via oxlint-tsgolint).
//
// This is what feeds *type* errors back to Claude: tsgo's LSP only pulls diagnostics and
// Claude Code consumes pushed ones, and while `oxlint --lsp` does push, it publishes lint
// and type-aware rules only — never the TSxxxx diagnostics. Exit 2 shows stderr to Claude.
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

// Editing a config file can break every source file, so lint after those too.
const isSource = /\.[cm]?[jt]sx?$/u.test(filePath);
const isConfig =
  /(?:^|\/)(?:\.oxlintrc\.json|\.oxfmtrc\.json|tsconfig\.json|package\.json|bunfig\.toml)$/u.test(
    filePath,
  );
if (!isSource && !isConfig) process.exit(0);

// Safe lint fixes are as deterministic as formatting, so apply them instead of spending a
// round-trip reporting them. Scoped to the edited file so unrelated files are never
// rewritten behind Claude's back, then re-formatted because a fix can undo oxfmt's output.
const absolutePath = filePath.startsWith("/") ? filePath : `${cwd}/${filePath}`;
async function readEdited(): Promise<string | undefined> {
  try {
    return await Bun.file(absolutePath).text();
  } catch {
    return undefined;
  }
}

let fixed = false;
if (isSource) {
  const before = await readEdited();
  await $`./node_modules/.bin/oxlint --fix ${filePath}`.cwd(cwd).quiet().nothrow();
  await $`./node_modules/.bin/oxfmt --no-error-on-unmatched-pattern ${filePath}`
    .cwd(cwd)
    .quiet()
    .nothrow();
  const after = await readEdited();
  fixed = before !== undefined && after !== undefined && before !== after;
}

// Lint the whole project: a type change in one file can break another.
const result = await $`./node_modules/.bin/oxlint --format agent`.cwd(cwd).quiet().nothrow();
if (result.exitCode === 0) {
  // Report an applied fix even on success: Claude's edit is no longer what's on disk.
  if (fixed) {
    console.error(`oxlint applied safe fixes to ${filePath}; re-read it before editing again.`);
    process.exit(2);
  }
  process.exit(0);
}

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
