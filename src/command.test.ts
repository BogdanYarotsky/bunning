import assert from "node:assert/strict";
import { test } from "node:test";

import { command, integer, oneOf, text } from "./command.ts";

let received: unknown;

const sample = command({
  summary: "Sample",
  args: {
    source: { type: text, help: "where from" },
    target: { type: text, default: ".", help: "where to" },
  },
  options: {
    level: { type: oneOf("low", "high"), required: true, help: "how much" },
    maxCount: { type: integer, default: 3, help: "how many" },
    since: { type: text, help: "how old" },
    token: { type: text, env: "SAMPLE_TOKEN", required: true, help: "who asks" },
    dryRun: { help: "change nothing" },
  },
  run(values) {
    received = values;
  },
});

test("parses every kind of param", async () => {
  process.env["SAMPLE_TOKEN"] = "secret";
  await sample.run("sample", ["src", "--level", "low"]);
  assert.deepEqual(received, {
    source: "src",
    target: ".",
    level: "low",
    maxCount: 3,
    since: undefined,
    token: "secret",
    dryRun: false,
  });
  await sample.run("sample", [
    "--level=high",
    "--max-count=-1",
    "--since",
    "",
    "--token=given",
    "--dry-run",
    "--",
    "-a",
    "b",
  ]);
  assert.deepEqual(received, {
    source: "-a",
    target: "b",
    level: "high",
    maxCount: -1,
    since: "",
    token: "given",
    dryRun: true,
  });
});

test("rejects bad input with a message that says what was expected", async () => {
  process.env["SAMPLE_TOKEN"] = "";
  for (const [argv, message] of [
    [["--level", "low"], "missing <source>"],
    [["src"], "missing --level"],
    [["src", "--level", "mid"], '--level: expected low|high, got "mid"'],
    [["src", "--level", "low", "--max-count", "1.5"], '--max-count: expected integer, got "1.5"'],
    [["src", "--level", "low", "--max-count", "9".repeat(20)], /^--max-count: expected integer/u],
    [["src", "--level", "low"], "missing --token or SAMPLE_TOKEN"],
    [["src", "dst", "a", "b"], "unexpected argument: a b"],
  ] as const) {
    await assert.rejects(sample.run("sample", argv), { exitCode: 2, message });
  }
});

test("documents every param in its help", async () => {
  assert.equal(
    await sample.run("cli sample", ["--help"]),
    `Sample

Usage: cli sample <source> [target] [options]

Arguments:
  <source>  where from
  [target]  where to (default: ".")

Options:
  --level <low|high>     how much (required)
  --max-count <integer>  how many (default: 3)
  --since <text>         how old
  --token <text>         who asks (required, or SAMPLE_TOKEN)
  --dry-run              change nothing
  --help                 show this help`,
  );
});
