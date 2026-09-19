#!/usr/bin/env bun
import { Command } from "@commander-js/extra-typings";

import pkg from "../package.json";
import { greetCommand } from "./commands/greet.ts";

export function createProgram() {
  return new Command()
    .name("bunning")
    .description("Example Bun CLI")
    .version(pkg.version)
    .showHelpAfterError()
    .addCommand(greetCommand());
}

if (import.meta.main) {
  await createProgram().parseAsync();
}
