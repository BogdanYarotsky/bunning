import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

import { capture } from "./exec.ts";

const node = process.execPath;

test("captures stdout without the final newline", async () => {
  assert.equal(await capture(node, ["-e", "console.log('a'); console.log('b')"]), "a\nb");
});

test("runs in the given folder and adds to the environment", async () => {
  const script = "console.log(process.cwd() === '/', process.env.GREETING, 'PATH' in process.env)";
  const options = { cwd: "/", env: { GREETING: "hi" } };
  assert.equal(await capture(node, ["-e", script], options), "true hi true");
});

test("fails when the program fails, is stopped or doesn't exist", async () => {
  await assert.rejects(capture(node, ["-e", "process.exit(3)"]), {
    exitCode: 1,
    message: `${node} exited with code 3`,
  });
  await assert.rejects(capture(node, ["-e", "process.kill(process.pid)"]), {
    exitCode: 1,
    message: `${node} was stopped by SIGTERM`,
  });
  await assert.rejects(capture("no-such-program", []), {
    exitCode: 1,
    message: "cannot run no-such-program: spawn no-such-program ENOENT",
  });
});

test("after SIGTERM waits for running programs, then exits without going on", () => {
  const program = `
    process.on("SIGTERM", () => { console.log("cleaned up"); process.exit(); });
    setInterval(() => {}, 1000);
    process.kill(process.ppid);`;
  const command = `
    import { capture, exec } from ${JSON.stringify(import.meta.resolve("./exec.ts"))};
    const slow = exec(process.execPath, ["-e", ${JSON.stringify(program)}]);
    const quick = capture("sleep", ["60"]).catch(() => exec("echo", ["next step"]));
    await Promise.allSettled([slow, quick]);
    console.log("went on");`;
  const { status, stdout, stderr } = spawnSync(node, ["--input-type=module", "-e", command], {
    encoding: "utf8",
  });
  assert.deepEqual({ status, stdout }, { status: 143, stdout: "" });
  assert.match(stderr, /\ncleaned up\nstopped by SIGTERM\n$/u);
  assert.doesNotMatch(stderr, /next step\n/u);
});
