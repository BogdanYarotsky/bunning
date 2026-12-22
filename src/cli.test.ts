import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";

import pkg from "../package.json" with { type: "json" };
import { capture } from "./exec.ts";

const repo = mkdtempSync(join(tmpdir(), "cli-test-"));

before(async () => {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  await capture("git", ["init", "--quiet"], { cwd: repo });
  for (const subject of ["first", "second"]) {
    const commit = ["commit", "--quiet", "--allow-empty", "--no-verify", "--no-gpg-sign"];
    await capture("git", [...identity, ...commit, "-m", subject], { cwd: repo });
  }
});

after(() => {
  rmSync(repo, { recursive: true });
});

function cli(...args: readonly string[]) {
  const entry = join(import.meta.dirname, "cli.ts");
  const options = { cwd: repo, encoding: "utf8" } as const;
  const { status, stdout, stderr } = spawnSync(process.execPath, [entry, ...args], options);
  return { status, stdout, stderr };
}

test("prints its version and help", () => {
  assert.deepEqual(cli("--version"), { status: 0, stdout: `${pkg.version}\n`, stderr: "" });
  assert.match(
    cli("--help").stdout,
    /^Usage: \S+ <command>.*\n {2}commits {2}List recent commits\n/su,
  );
});

test("reports bad usage on stderr with exit code 2", () => {
  for (const [args, message] of [
    [[], /^error: missing command\n\nUsage: /u],
    [["nope"], /^error: unknown command "nope"\n\nUsage: /u],
    [["constructor"], /^error: unknown command "constructor"/u],
    [["commits", "--nope"], /^error: Unknown option '--nope'/u],
  ] as const) {
    const { status, stdout, stderr } = cli(...args);
    assert.deepEqual({ status, stdout }, { status: 2, stdout: "" });
    assert.match(stderr, message);
  }
});

test("lists commits as text", () => {
  const { status, stdout } = cli("commits", "--fetch", "HEAD", "-n", "1");
  assert.equal(status, 0);
  assert.match(stdout, /^[0-9a-f]+\tsecond\n$/u);
});

test("lists commits as JSON", () => {
  const { stdout } = cli("commits", "--json");
  assert.match(
    stdout,
    /^\[\{"hash":"[0-9a-f]+","subject":"second"\},\{"hash":"[0-9a-f]+","subject":"first"\}\]\n$/u,
  );
  assert.equal(cli("commits", "--json", "--limit", "0").stdout, "[]\n");
});

test("reports a failed program in one line with exit code 1", () => {
  const { status, stdout, stderr } = cli("commits", "no-such-ref");
  assert.deepEqual({ status, stdout }, { status: 1, stdout: "" });
  assert.match(stderr, /\nerror: git exited with code 128\n$/u);
});
