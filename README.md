# bunning

A template for command-line tools in TypeScript. Node runs the source as it is: no build step, no runtime dependencies.

```console
$ ./src/cli.ts commits --limit 2
5711c4b	Say which LSP questions tsc --lsp can actually answer
0c239ae	Cut the over-engineered gates down to the ones that fire
```

It needs Node 22.18 or newer, in a build that includes TypeScript support. Builds from nodejs.org and the `node` Docker images do; the Debian and Ubuntu `apt` package doesn't. To check, `node -p process.features.typescript` should print `strip`.

## Start a tool

1. Set `name` and `bin` in `package.json`. The CLI takes its name and version from there.
2. Run `npm install`, which also turns on the pre-commit hook.
3. Replace `src/commands/commits.ts` with your first command and register it in `src/cli.ts`.

## Write a command

```ts
export const resize = command({
  summary: "Resize an image",
  args: { file: { type: text, help: "image to resize" } },
  options: {
    width: { type: integer, short: "w", required: true, help: "new width in pixels" },
    format: { type: oneOf("png", "webp"), default: "png", help: "output format" },
    dryRun: { help: "print the plan and change nothing" },
  },
  async run({ file, width, format, dryRun }) {
    // file: string, width: number, format: "png" | "webp", dryRun: boolean
  },
});
```

That is the whole definition: parsing, validation, `--dry-run` and `--help` follow from it. For another kind of value, write a `Type`:

```ts
const url: Type<URL> = { hint: "url", parse: (raw) => URL.parse(raw) ?? undefined };
```

To run other programs, use `exec()`, which streams their output, or `capture()`, which returns it. Both fail when the program fails, and both pass on SIGINT and SIGTERM so that it can clean up.

## What callers can rely on

- **stdout** carries only the result. Progress, errors and the output of `exec()` go to **stderr**.
- **Exit codes**: 0 success, 1 failure, 2 wrong usage, 128 + _n_ stopped by signal _n_.
- Color appears only on a terminal, and never with `NO_COLOR` set.

## Check

`npm run check` tests formatting, lint, types and line coverage in about a second. The pre-commit hook runs the same command. `npm run fix` repairs what can be repaired automatically.

## Ship

A checkout is a release: copy it anywhere and run `src/cli.ts`, with no install. Publishing to a package registry is the exception, because Node doesn't run TypeScript inside `node_modules`; compile to JavaScript first.
