#!/usr/bin/env node
import { styleText } from "node:util";

import pkg from "../package.json" with { type: "json" };
import { commits } from "./commands/commits.ts";
import { CliError, FAILURE, USAGE } from "./errors.ts";
import { programHelp } from "./help.ts";

const commands = new Map(Object.entries({ commits }));

async function main([name, ...argv]: readonly string[]) {
  const help = programHelp(pkg.name, commands);
  if (name === undefined) throw new CliError(`missing command\n\n${help}`, USAGE);
  if (name === "--help" || name === "-h") return help;
  if (name === "--version") return pkg.version;
  const command = commands.get(name);
  if (command === undefined) throw new CliError(`unknown command "${name}"\n\n${help}`, USAGE);
  return command.run(`${pkg.name} ${name}`, argv);
}

try {
  const result = (await main(process.argv.slice(2))) ?? "";
  if (result !== "") console.log(result);
} catch (error) {
  const label = styleText("red", "error:", { stream: process.stderr });
  console.error(label, error instanceof CliError ? error.message : error);
  process.exitCode = error instanceof CliError ? error.exitCode : FAILURE;
}
