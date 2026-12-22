import { type ChildProcess, spawn, type SpawnOptions } from "node:child_process";
import { once } from "node:events";
import { constants } from "node:os";
import { text } from "node:stream/consumers";
import { styleText } from "node:util";

import { CliError, FAILURE, messageOf } from "./errors.ts";

type Options = Pick<SpawnOptions, "cwd" | "env">;

/** Runs a program. What it prints goes to our stderr, because our stdout carries only data. */
export async function exec(
  file: string,
  args: readonly string[],
  options?: Options,
): Promise<void> {
  console.error(styleText("dim", `$ ${[file, ...args].join(" ")}`, { stream: process.stderr }));
  await supervise(file, args, { ...options, stdio: ["inherit", 2, "inherit"] });
}

/** Runs a program and returns its stdout, without the final newline. */
export async function capture(
  file: string,
  args: readonly string[],
  options?: Options,
): Promise<string> {
  const stdout = await supervise(file, args, { ...options, stdio: ["inherit", "pipe", "inherit"] });
  return stdout.replace(/\r?\n$/u, "");
}

async function supervise(file: string, args: readonly string[], options: SpawnOptions) {
  let child: ChildProcess | undefined;
  const received: NodeJS.Signals[] = [];
  const forward = (signal: NodeJS.Signals) => {
    received.push(signal);
    // Ctrl-C in a terminal reaches the child by itself, and a second one often means "force quit".
    if (signal !== "SIGINT" || !process.stdin.isTTY) child?.kill(signal);
  };
  // Listening before the child exists: a signal in between would end us and orphan it.
  process.on("SIGINT", forward).on("SIGTERM", forward);
  try {
    child = spawn(file, args, options);
    const stdout = child.stdout === null ? "" : text(child.stdout);
    const [output] = await Promise.all([stdout, once(child, "close")]);
    assertSuccess(file, child.exitCode, received[0] ?? child.signalCode);
    return output;
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`cannot run ${file}: ${messageOf(error)}`, FAILURE, { cause: error });
  } finally {
    process.off("SIGINT", forward).off("SIGTERM", forward);
  }
}

function assertSuccess(file: string, code: number | null, signal: NodeJS.Signals | null) {
  if (signal !== null) {
    throw new CliError(`${file} was stopped by ${signal}`, 128 + constants.signals[signal]);
  }
  if (code !== 0) throw new CliError(`${file} exited with code ${String(code)}`);
}
