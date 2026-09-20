import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

// The guard in src/test-preload.ts only fails tests, so it can't be checked from inside
// the suite it protects: a test that asserts nothing would just fail. Run the fixtures in
// a child `bun test` instead and assert on its output.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FIXTURE = "./src/fixtures/ineffective-tests.ts";

test("the assertion guard rejects tests that assert nothing", async () => {
  const proc = Bun.spawn([process.execPath, "test", FIXTURE], {
    cwd: ROOT,
    env: { ...process.env, CI: "true" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  const output = stdout + stderr;

  expect(exitCode).not.toBe(0);
  // One per fixture: no matcher, no expect at all, and an assertion never reached.
  expect(output.match(/expected at least one assertion/gu)).toHaveLength(3);
});
