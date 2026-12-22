import { parseArgs, type ParseArgsOptionsConfig } from "node:util";

import { CliError, messageOf, USAGE } from "./errors.ts";
import { commandHelp, kebab } from "./help.ts";

/** Reads one value from the command line; undefined means the text isn't a T. */
export interface Type<T> {
  readonly hint: string;
  readonly parse: (raw: string) => T | undefined;
}

export const text: Type<string> = { hint: "text", parse: (raw) => raw };

export const integer: Type<number> = {
  hint: "integer",
  parse(raw) {
    const value = /^-?\d+$/u.test(raw) ? Number(raw) : Number.NaN;
    return Number.isSafeInteger(value) ? value : undefined;
  },
};

export const oneOf = <const T extends string>(...choices: readonly T[]): Type<T> => ({
  hint: choices.join("|"),
  parse: (raw) => choices.find((choice) => choice === raw),
});

/** Required unless it has a default. */
export interface Argument {
  readonly help: string;
  readonly type: Type<unknown>;
  readonly default?: unknown;
}

/** A flag when it has no type; otherwise optional unless it is required or has a default. */
export interface Option {
  readonly help: string;
  readonly type?: Type<unknown>;
  /** The variable to read when the option is missing. Secrets belong here. */
  readonly env?: string;
  readonly default?: unknown;
  readonly required?: true;
}

export type Specs<S> = Readonly<Record<string, S>>;

/** Rejects misspelled keys, defaults that don't match their type, and flags with more than a help. */
type Checked<S, Shape> = {
  readonly [K in keyof S]: (S[K] extends { type: Type<infer T> }
    ? { readonly default?: T }
    : Readonly<Partial<Record<Exclude<keyof Option, "help">, never>>>) &
    Readonly<Record<Exclude<keyof S[K], keyof Shape>, never>>;
};

type Value<S> = S extends { type: Type<infer T> }
  ? S extends { default: unknown } | { required: true }
    ? T
    : T | undefined
  : boolean;

type Values<A, O> = { readonly [K in keyof A]: Value<A[K] & { required: true }> } & {
  readonly [K in keyof O]: Value<O[K]>;
};

export interface Spec {
  readonly summary: string;
  readonly args: Specs<Argument>;
  readonly options: Specs<Option>;
}

/** What a command returns is printed on stdout. */
type Result = string | void;

export interface Command {
  readonly summary: string;
  readonly run: (name: string, argv: readonly string[]) => Promise<Result>;
}

export function command<A extends Specs<Argument>, O extends Specs<Option>>(spec: {
  readonly summary: string;
  readonly args: A & Checked<A, Argument>;
  readonly options: O & Checked<O, Option>;
  readonly run: (values: Values<A, O>) => Promise<Result> | Result;
}): Command {
  return {
    summary: spec.summary,
    async run(name, argv) {
      const values = parse(argv, spec.args, spec.options);
      return values === "help" ? commandHelp(name, spec) : spec.run(values);
    },
  };
}

function parse<A extends Specs<Argument>, O extends Specs<Option>>(
  argv: readonly string[],
  args: A,
  options: O,
): Values<A, O> | "help";
function parse(argv: readonly string[], args: Specs<Argument>, options: Specs<Option>) {
  const { values, positionals } = tokenize(argv, options);
  if (values["help"] === true) return "help";

  const parsed: Record<string, unknown> = {};
  for (const [key, arg] of Object.entries(args)) {
    parsed[key] = read(`<${kebab(key)}>`, positionals.shift(), { required: true, ...arg });
  }
  if (positionals.length > 0) {
    throw new CliError(`unexpected argument: ${positionals.join(" ")}`, USAGE);
  }
  for (const [key, option] of Object.entries(options)) {
    parsed[key] = read(`--${kebab(key)}`, values[kebab(key)] ?? variable(option), option);
  }
  return parsed;
}

function tokenize(argv: readonly string[], options: Specs<Option>) {
  const config: ParseArgsOptionsConfig = { help: { type: "boolean", short: "h" } };
  for (const [key, { type }] of Object.entries(options)) {
    config[kebab(key)] = { type: type === undefined ? "boolean" : "string" };
  }
  try {
    return parseArgs({ args: argv, options: config, allowPositionals: true });
  } catch (error) {
    throw new CliError(messageOf(error), USAGE);
  }
}

function variable({ env }: Option) {
  const value = env === undefined ? undefined : process.env[env];
  // An unset variable often arrives as an empty one.
  return value === "" ? undefined : value;
}

function read(label: string, raw: unknown, spec: Option) {
  if (spec.type === undefined) return raw === true;
  if (typeof raw !== "string") {
    if (spec.required === true && spec.default === undefined) {
      throw new CliError(
        `missing ${label}${spec.env === undefined ? "" : ` or ${spec.env}`}`,
        USAGE,
      );
    }
    return spec.default;
  }
  const value = spec.type.parse(raw);
  if (value === undefined) {
    throw new CliError(`${label}: expected ${spec.type.hint}, got "${raw}"`, USAGE);
  }
  return value;
}
