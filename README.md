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
2. Run `npm install`. It also turns on the pre-commit hook, unless the template sits in a subfolder of another repository.
3. Replace `src/commands/commits.ts` with your first command and register it in `src/cli.ts`.

## Write a command

```ts
export const resize = command({
  summary: "Resize an image",
  args: { file: { type: text, help: "image to resize" } },
  options: {
    width: { type: integer, required: true, help: "new width in pixels" },
    format: { type: oneOf("png", "webp"), default: "png", help: "output format" },
    apiKey: { type: text, env: "RESIZE_API_KEY", help: "key for the resize service" },
    dryRun: { help: "print the plan and change nothing" },
  },
  async run({ file, width, format, apiKey, dryRun }) {
    // string, number, "png" | "webp", string | undefined, boolean
    return "printed on stdout";
  },
});
```

That is the whole definition: parsing, validation, `--dry-run` and `--help` follow from it. For another kind of value, write a `Type`:

```ts
const url: Type<URL> = { hint: "url", parse: (raw) => URL.parse(raw) ?? undefined };
```

To run other programs, use `exec()`, which streams their output, or `capture()`, which returns it. Both print the command first and fail when the program fails.

## What callers can rely on

- **stdout** carries only the result. Progress, errors and the output of `exec()` go to **stderr**.
- **Exit codes**: 0 success, 1 failure, 2 wrong usage, 130 stopped by SIGINT, 143 stopped by SIGTERM.
- **Stopping**: the programs it runs get the signal and time to clean up. Nothing new starts, and the CLI exits after the last one.
- **Color** follows the terminal, `NO_COLOR` and `FORCE_COLOR`.

## Check

`npm run check` tests formatting, lint, types and coverage in about a second. The pre-commit hook runs the same command. `npm run fix` repairs what can be repaired automatically.

## Ship

A checkout is a release: copy it anywhere and run `src/cli.ts`, with no install. Installing it as a package is the exception, because Node doesn't run TypeScript inside `node_modules`; compile to JavaScript first.
