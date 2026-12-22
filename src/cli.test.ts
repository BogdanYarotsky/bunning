import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);

async function cli(...args: string[]) {
  const { stdout } = await run(join(import.meta.dirname, "cli.ts"), args);
  return stdout;
}

test("doctor prints the version of each tool", async () => {
  assert.match(await cli("doctor"), /^git: .+\nnode: v.+\n$/u);
  assert.equal(await cli("doctor", "--tool", "node"), `node: ${process.version}\n`);
});

test("wrong usage and failed programs fail the command", async () => {
  await assert.rejects(cli("nope"), /unknown command "nope", expected one of: doctor/u);
  await assert.rejects(cli("doctor", "--nope"), /Unknown option '--nope'/u);
  await assert.rejects(cli("doctor", "--tool", "no-such-tool"), /spawnSync no-such-tool ENOENT/u);
});
