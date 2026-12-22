# bunning

A template for command-line tools in TypeScript. It sets up the tooling and leaves the code to you: Node runs the source as it is, with no build step, no runtime dependencies and no framework.

```console
$ ./src/cli.ts doctor
git: git version 2.53.0
node: v24.24.0
```

It needs Node 22.18 or newer, in a build that includes TypeScript support. Builds from nodejs.org and the `node` Docker images do; the Debian and Ubuntu `apt` package doesn't. To check, `node -p process.features.typescript` should print `strip`.

## Start a tool

1. Set `name` and `bin` in `package.json`.
2. Run `npm install`. It also turns on the pre-commit hook, unless the template sits in a subfolder of another repository.
3. Replace `src/commands/doctor.ts` with your first command and register it in `src/cli.ts`.

A command is a function that gets the arguments. Node covers the rest: `parseArgs()` reads typed options and rejects unknown ones, `execFileSync()` runs a program and throws when it fails, and an error nobody catches is printed on stderr and ends the CLI with exit code 1.

## Check

`npm run check` takes about a second, and the pre-commit hook runs it too:

- **oxfmt** formats, **oxlint** lints and reports TypeScript's own errors.
- **knip** finds what nothing uses: files, exports, dependencies, a command nobody registered.
- **node --test** runs the tests and wants every line and function covered.

`npm run fix` repairs what can be repaired automatically.

## Ship

A checkout is a release: copy it anywhere and run `src/cli.ts`, with no install. Installing it as a package is the exception, because Node doesn't run TypeScript inside `node_modules`; compile to JavaScript first.
