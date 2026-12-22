# Working on this CLI

`npm run check` is the gate, and it has to pass before a change is done. Never loosen it to get there: no weaker lint, type or coverage settings, no suppressions, no skipped tests. Fix the code, or stop and ask.

The tools enforce the style, so this file lists only what they can't check:

- `src/commands/doctor.ts` is the model for a command. Use what Node ships before writing a helper, and share code only once a second command needs it.
- Let errors escape: Node prints them and exits with 1. Catch one only to do something about it.
- `execFileSync()` returns the output with `encoding: "utf8"` and streams it with `stdio: "inherit"`.
- Read secrets from `process.env` and hand them on through `env: { ...process.env, TOKEN: token }`, never as arguments: a failed program's arguments are printed.
- Parsed JSON is `unknown`. Check it with `typeof` and `in`, or ask the program for plain text. A type predicate that checks less than it claims is a cast.
- Test a command by running the CLI, as `src/cli.test.ts` does. To test one that calls an external program, put a stub with that name first on `PATH`.
- Comments say why, never what.

## Things that surprise

- SIGINT and SIGTERM end the CLI at once: `catch`, `finally` and `exit` handlers don't run.
- `execFileSync()` fails with `ENOBUFS` when it has to return more than 1 MB. Raise `maxBuffer`, or stream.
- Node only strips types. It ignores `tsconfig.json` and runs syntax newer than itself as written, so `using` passes the type check and then fails on Node 22.
- `target`, `lib` and `@types/node` match the oldest Node in `engines`. Raise all four together.
- oxlint reports the type errors too, through `oxlint-tsgolint`. There is no `tsc`.
