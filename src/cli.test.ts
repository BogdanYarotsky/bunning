import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { CommanderError } from "@commander-js/extra-typings";
import { createProgram } from "./cli.ts";

let logs: string[];
let logSpy: ReturnType<typeof spyOn<Console, "log">>;

beforeEach(() => {
  logs = [];
  logSpy = spyOn(console, "log").mockImplementation((...args: readonly unknown[]) => {
    logs.push(args.join(" "));
  });
});

afterEach(() => {
  logSpy.mockRestore();
});

// exitOverride() makes Commander throw instead of calling process.exit,
// and configureOutput() captures help/error text instead of printing it.
async function run(...args: readonly string[]) {
  const stderr: string[] = [];
  const program = createProgram();
  for (const cmd of [program, ...program.commands]) {
    cmd.exitOverride().configureOutput({
      writeOut: () => {},
      writeErr: (s) => {
        stderr.push(s);
      },
    });
  }
  await program.parseAsync(args, { from: "user" });
  return stderr.join("");
}

// bun-types declares `.rejects` matchers as sync (void), so awaiting them is a
// lint error; capture the rejection ourselves instead.
async function runError(...args: readonly string[]) {
  try {
    await run(...args);
  } catch (error) {
    return error;
  }
  throw new Error(`expected \`${args.join(" ")}\` to fail`);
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
  expect(await runError("greet", "Ada", "--lang", "fr")).toBeInstanceOf(CommanderError);
});

test("rejects a non-integer --times", async () => {
  const error = await runError("greet", "Ada", "--times", "abc");
  expect(error).toBeInstanceOf(CommanderError);
  expect(error).toHaveProperty("message", expect.stringMatching(/positive integer/u));
});
