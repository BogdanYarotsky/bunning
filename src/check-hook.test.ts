import { expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(new URL("../.claude/hooks/check.ts", import.meta.url));

test("the edit hook reports a failure from its second formatter pass", async () => {
  const project = await mkdtemp(join(tmpdir(), "bunning-check-hook-"));
  try {
    const bin = join(project, "node_modules", ".bin");
    await mkdir(bin, { recursive: true });
    const formatter = join(bin, "oxfmt");
    const linter = join(bin, "oxlint");
    await Bun.write(
      formatter,
      `#!/bin/sh
if [ -f formatter-ran ]; then
  echo formatter-second-pass-failed >&2
  exit 23
fi
: > formatter-ran
`,
    );
    await Bun.write(linter, "#!/bin/sh\nexit 0\n");
    await chmod(formatter, 0o755);
    await chmod(linter, 0o755);
    await Bun.write(join(project, "input.ts"), "export const value = 1;\n");

    const proc = Bun.spawn([process.execPath, HOOK], {
      cwd: project,
      env: { ...process.env, CLAUDE_PROJECT_DIR: project },
      stdin: new Blob([JSON.stringify({ tool_input: { file_path: "input.ts" } })]),
      stdout: "ignore",
      stderr: "pipe",
    });
    const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);

    expect(exitCode).toBe(2);
    expect(stderr).toContain("formatter-second-pass-failed");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
});
