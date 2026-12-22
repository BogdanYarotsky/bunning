import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";

function cli(...args: string[]) {
  const entry = join(import.meta.dirname, "cli.ts");
  return execFileSync(entry, args, { encoding: "utf8", stdio: "pipe" });
}

test("doctor prints the version of each tool", () => {
  assert.match(cli("doctor"), /^git: .+\nnode: v.+\n$/u);
  assert.equal(cli("doctor", "--tool", "node"), `node: ${process.version}\n`);
});

test("wrong usage and failed programs fail the command", () => {
  assert.throws(() => cli("nope"), /unknown command "nope", expected one of: doctor/u);
  assert.throws(() => cli("doctor", "--nope"), /Unknown option '--nope'/u);
  assert.throws(() => cli("doctor", "--tool", "no-such-tool"), /spawnSync no-such-tool ENOENT/u);
});
