#!/usr/bin/env node
import { doctor } from "./commands/doctor.ts";

type Command = (args: string[]) => Promise<void> | void;

const commands = new Map<string, Command>(Object.entries({ doctor }));

const [name = "", ...args] = process.argv.slice(2);
const command = commands.get(name);
if (command === undefined) {
  throw new Error(`unknown command "${name}", expected one of: ${[...commands.keys()].join(", ")}`);
}
await command(args);
