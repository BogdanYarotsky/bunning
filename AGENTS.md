# Working on this CLI

`npm run check` is the gate, and it has to pass before a change is done. Never loosen it to get there: no weaker lint, type or coverage settings, no suppressions, no skipped tests. Fix the code, or stop and ask.

The tools enforce the style, so this file lists only what they can't check:

- One command per file in `src/commands/`, registered in `src/cli.ts`. `commits.ts` is the model.
- stdout is the command's result and nothing else. Offer `--json` when the result has structure.
- Throw `CliError` when the message alone tells the user what to do. Let anything unexpected escape, so that it prints its stack trace.
- Take secrets from environment variables. Arguments show up in process lists, and `exec()` prints them.
- Test a command by running the CLI as a child process, as `src/cli.test.ts` does. To test one that calls an external program, put a stub with that name first on `PATH`.
- Comments say why, never what.

## Things that surprise

- Node only strips types. It ignores `tsconfig.json` and runs syntax newer than itself as written, so `using` passes the type check and then fails on Node 22.
- `target`, `lib` and `@types/node` match the oldest Node in `engines`. Raise all four together.
- oxlint reports the type errors too, through `oxlint-tsgolint`. There is no `tsc`.
