import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { test } from "node:test";

import { capture } from "./exec.ts";

const node = process.execPath;

test("captures stdout without the final newline", async () => {
  assert.equal(await capture(node, ["-e", "console.log('a'); console.log('b')"]), "a\nb");
});

test("passes on cwd and env", async () => {
  const script = "process.stdout.write(process.env.GREETING)";
  assert.equal(
    await capture(node, ["-e", script], { cwd: tmpdir(), env: { GREETING: "hi" } }),
    "hi",
  );
});

test("fails when the program fails, is stopped or doesn't exist", async () => {
  await assert.rejects(capture(node, ["-e", "process.exit(3)"]), {
    exitCode: 1,
    message: `${node} exited with code 3`,
  });
  await assert.rejects(capture(node, ["-e", "process.kill(process.pid)"]), {
    exitCode: 143,
    message: `${node} was stopped by SIGTERM`,
  });
  await assert.rejects(capture("no-such-program", []), {
    exitCode: 1,
    message: "cannot run no-such-program: spawn no-such-program ENOENT",
  });
});

test("streams to stderr and lets the program clean up on SIGTERM", () => {
  const program = `
    process.on("SIGTERM", () => { console.log("cleaned up"); process.exit(); });
    setInterval(() => {}, 1000);
    process.kill(process.ppid);`;
  const caller = `
    import { exec } from ${JSON.stringify(import.meta.resolve("./exec.ts"))};
    await exec(process.execPath, ["-e", ${JSON.stringify(program)}]);`;
  const { stdout, stderr } = spawnSync(node, ["--input-type=module", "-e", caller], {
    encoding: "utf8",
  });
  assert.equal(stdout, "");
  assert.match(stderr, /\ncleaned up\n.*was stopped by SIGTERM/su);
});
