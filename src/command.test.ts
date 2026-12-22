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
    level: { type: oneOf("low", "high"), short: "l", required: true, help: "how much" },
    maxCount: { type: integer, default: 3, help: "how many" },
    since: { type: text, help: "how old" },
    dryRun: { help: "change nothing" },
  },
  run(values) {
    received = values;
  },
});

test("parses every kind of param", async () => {
  await sample.run("sample", ["src", "-l", "low"]);
  assert.deepEqual(received, {
    source: "src",
    target: ".",
    level: "low",
    maxCount: 3,
    since: undefined,
    dryRun: false,
  });
  await sample.run("sample", [
    "--level=high",
    "--max-count=-1",
    "--since",
    "",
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
    dryRun: true,
  });
});

test("rejects bad input with a message that says what was expected", async () => {
  for (const [argv, message] of [
    [["-l", "low"], "missing <source>"],
    [["src"], "missing --level"],
    [["src", "-l", "mid"], '--level: expected low|high, got "mid"'],
    [["src", "-l", "low", "--max-count", "1.5"], '--max-count: expected integer, got "1.5"'],
    [["src", "-l", "low", "--max-count", "9".repeat(20)], /^--max-count: expected integer/u],
    [["src", "dst", "a", "b"], "unexpected argument: a b"],
  ] as const) {
    await assert.rejects(sample.run("sample", argv), { exitCode: 2, message });
  }
});

test("documents every param in its help", async (t) => {
  const log = t.mock.method(console, "log", () => {});
  await sample.run("cli sample", ["--help"]);
  assert.equal(
    log.mock.calls[0]?.arguments[0],
    `Sample

Usage: cli sample <source> [target] [options]

Arguments:
  <source>  where from
  [target]  where to (default: ".")

Options:
  -l, --level <low|high>     how much (required)
      --max-count <integer>  how many (default: 3)
      --since <text>         how old
      --dry-run              change nothing
  -h, --help                 show this help`,
  );
});
