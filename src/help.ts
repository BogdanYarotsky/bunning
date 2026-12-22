import type { Argument, Command, Option, Spec } from "./command.ts";

/** Code names params in camelCase, the command line in kebab-case. */
export const kebab = (key: string): string =>
  key.replaceAll(/[A-Z]+/gu, (letters) => `-${letters.toLowerCase()}`);

type Row = readonly [label: string, description: string];

function section(title: string, rows: readonly Row[]) {
  const width = Math.max(...rows.map(([label]) => label.length));
  const lines = rows.map(([label, description]) => `  ${label.padEnd(width)}  ${description}`);
  return rows.length === 0 ? [] : [[`${title}:`, ...lines].join("\n")];
}

function describe({ help, env, required, default: fallback }: Option) {
  const notes = [
    ...(required === true ? ["required"] : []),
    ...(env === undefined ? [] : [`or ${env}`]),
    ...(fallback === undefined ? [] : [`default: ${JSON.stringify(fallback)}`]),
  ];
  return notes.length === 0 ? help : `${help} (${notes.join(", ")})`;
}

function argumentRow([key, arg]: readonly [string, Argument]): Row {
  return [arg.default === undefined ? `<${kebab(key)}>` : `[${kebab(key)}]`, describe(arg)];
}

function optionRow([key, option]: readonly [string, Option]): Row {
  const value = option.type === undefined ? "" : ` <${option.type.hint}>`;
  return [`--${kebab(key)}${value}`, describe(option)];
}

export function commandHelp(name: string, { summary, args, options }: Spec): string {
  const positionals = Object.entries(args).map(argumentRow);
  const flags = Object.entries({ ...options, help: { help: "show this help" } });
  const usage = [name, ...positionals.map(([label]) => label), "[options]"].join(" ");
  return [
    summary,
    `Usage: ${usage}`,
    ...section("Arguments", positionals),
    ...section("Options", flags.map(optionRow)),
  ].join("\n\n");
}

export function programHelp(name: string, commands: ReadonlyMap<string, Command>): string {
  const rows = [...commands].map(([key, { summary }]): Row => [key, summary]);
  return [
    `Usage: ${name} <command> [options]`,
    ...section("Commands", rows),
    `Run "${name} <command> --help" for details.`,
  ].join("\n\n");
}
