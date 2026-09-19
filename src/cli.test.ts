import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { CommanderError } from "@commander-js/extra-typings";
import { createProgram } from "./cli.ts";

let logs: string[];
let logSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
  logs = [];
  logSpy = spyOn(console, "log").mockImplementation((...args) => {
    logs.push(args.join(" "));
  });
});

afterEach(() => logSpy.mockRestore());

// exitOverride() makes Commander throw instead of calling process.exit,
// and configureOutput() captures help/error text instead of printing it.
async function run(...args: string[]) {
  let stderr = "";
  const program = createProgram();
  for (const cmd of [program, ...program.commands]) {
    cmd.exitOverride().configureOutput({
      writeOut: () => {},
      writeErr: (s) => (stderr += s),
    });
  }
  await program.parseAsync(args, { from: "user" });
  return stderr;
}

test("greets with defaults", async () => {
  await run("greet", "Ada");
  expect(logs).toEqual(["Hello, Ada!"]);
});

test("applies lang, times and shout", async () => {
  await run("greet", "Ada", "-l", "es", "-t", "2", "--shout");
  expect(logs).toEqual(["HOLA, ADA!", "HOLA, ADA!"]);
});

test("rejects an invalid choice", async () => {
  await expect(run("greet", "Ada", "--lang", "fr")).rejects.toThrow(CommanderError);
});

test("rejects a non-integer --times", async () => {
  await expect(run("greet", "Ada", "--times", "abc")).rejects.toThrow(/positive integer/);
});
