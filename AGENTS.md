# Working on this CLI

`npm run check` is the gate, and it has to pass before a change is done. Never loosen it to get there: no weaker lint, type or coverage settings, no suppressions, no skipped tests. Fix the code, or stop and ask.

The tools enforce the style, so this file lists only what they can't check:

- `src/commands/commits.ts` is the model for a command. Offer `--json` when the result has structure.
- Throw `CliError` when the message alone tells the user what to do. Let anything unexpected escape, so that it prints its stack trace.
- Read a secret through an option's `env`, and hand it to a program through `env` too. `--help` prints defaults, and `exec()` and `capture()` print arguments.
- Parsed JSON is `unknown`. Check it with `typeof` and `in`, or ask the program for plain text. A type predicate that checks less than it claims is a cast.
- Test a command by running the CLI as a child process, as `src/cli.test.ts` does. To test one that calls an external program, put a stub with that name first on `PATH`.
- Comments say why, never what.

## Things that surprise

- SIGINT and SIGTERM end the CLI without running `catch` or `finally`. Remove temporary files in `process.once("exit", ...)`, which still runs then and has to be synchronous.
- Node only strips types. It ignores `tsconfig.json` and runs syntax newer than itself as written, so `using` passes the type check and then fails on Node 22.
- `target`, `lib` and `@types/node` match the oldest Node in `engines`. Raise all four together.
- oxlint reports the type errors too, through `oxlint-tsgolint`. There is no `tsc`.
