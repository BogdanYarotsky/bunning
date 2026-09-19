import { Command, InvalidArgumentError, Option } from "@commander-js/extra-typings";

function parsePositiveInt(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw new InvalidArgumentError("must be a positive integer.");
  }
  return n;
}

const GREETINGS = { en: "Hello", es: "Hola", de: "Hallo" } as const;

export const greetCommand = () =>
  new Command("greet")
    .description("Greet someone")
    .argument("<name>", "who to greet")
    .option("-s, --shout", "uppercase the greeting")
    .option("-t, --times <n>", "repeat the greeting", parsePositiveInt, 1)
    .addOption(
      new Option("-l, --lang <lang>", "greeting language")
        .choices(["en", "es", "de"] as const)
        .default("en" as const),
    )
    .addHelpText(
      "after",
      `
Examples:
  $ bunning greet Ada
  $ bunning greet Ada --lang es --times 3 --shout`,
    )
    .action((name, options) => {
      // name: string
      // options: { shout?: true; times: number; lang: "en" | "es" | "de" }
      let line = `${GREETINGS[options.lang]}, ${name}!`;
      if (options.shout) line = line.toUpperCase();
      for (let i = 0; i < options.times; i++) console.log(line);
    });
