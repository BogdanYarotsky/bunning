import { type ChildProcess, spawn, type StdioOptions } from "node:child_process";
import { once } from "node:events";
import { constants } from "node:os";
import { text } from "node:stream/consumers";
import { isatty } from "node:tty";
import { styleText } from "node:util";

import { CliError, FAILURE, messageOf } from "./errors.ts";

interface Options {
  readonly cwd?: string;
  /** Added to our own environment. */
  readonly env?: Readonly<Record<string, string>>;
}

/** Runs a program. What it prints goes to our stderr, because our stdout carries only the result. */
export async function exec(
  file: string,
  args: readonly string[],
  options?: Options,
): Promise<void> {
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

const running = new Set<ChildProcess>();
const inTerminal = [0, 1, 2].some((fd) => isatty(fd));
const { promise: forever } = Promise.withResolvers<never>();
let abortedBy: NodeJS.Signals | undefined;

process.on("SIGINT", abort).on("SIGTERM", abort);

function abort(signal: NodeJS.Signals) {
  abortedBy = signal;
  // Ctrl-C in a terminal reaches the programs by itself, and a second one often means "force quit".
  if (signal !== "SIGINT" || !inTerminal) for (const child of running) child.kill(signal);
  exitIfAborted();
}

/** Lets the running programs clean up first. */
function exitIfAborted() {
  if (abortedBy === undefined || running.size > 0) return;
  console.error(`stopped by ${abortedBy}`);
  process.exit(128 + constants.signals[abortedBy]);
}

async function supervise(
  file: string,
  args: readonly string[],
  { cwd, env, stdio }: Options & { readonly stdio: StdioOptions },
) {
  // An abort is not an error the command could catch: it just never gets past this point.
  if (abortedBy !== undefined) await forever;
  console.error(styleText("dim", `$ ${[file, ...args].join(" ")}`, { stream: process.stderr }));
  try {
    const child = spawn(file, args, { cwd, env: { ...process.env, ...env }, stdio });
    const ended = () => {
      running.delete(child);
      exitIfAborted();
    };
    running.add(child);
    child.once("exit", ended).once("error", ended);
    const stdout = child.stdout === null ? "" : text(child.stdout);
    const [output] = await Promise.all([stdout, once(child, "close")]);
    if (abortedBy !== undefined) await forever;
    assertSuccess(file, child);
    return output;
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`cannot run ${file}: ${messageOf(error)}`, FAILURE, { cause: error });
  }
}

function assertSuccess(file: string, { exitCode, signalCode }: ChildProcess) {
  if (signalCode !== null) throw new CliError(`${file} was stopped by ${signalCode}`);
  if (exitCode !== 0) throw new CliError(`${file} exited with code ${String(exitCode)}`);
}
