# Working on this CLI

`npm run check` is the gate, and it has to pass before a change is done. Never loosen it to get there: no weaker lint, type or coverage settings, no suppressions, no skipped tests. Fix the code, or stop and ask.

When you fix a mistake that could happen anywhere in the codebase, consider making it a rule, so that it can't come back: a built-in oxlint rule if there is one, otherwise a short pattern under `no-restricted-syntax`.

The tools enforce the style, so this file lists only what they can't check:

- `src/commands/doctor.ts` is the model for a command. Use what Node ships before writing a helper, and share code only once a second command needs it.
- Let errors escape: Node prints them and exits with 1. Catch one only to do something about it.
- `execFileSync()` returns the output with `encoding: "utf8"` and streams it with `stdio: "inherit"`.
- Secrets stay in `process.env`, which programs inherit. Check them with `if (!token)`, because an unset variable often arrives empty. Never pass them as arguments: a failed program's arguments and captured output are printed.
- Parsed JSON is `unknown`. Check it with `typeof` and `in`, or ask the program for plain text. A type predicate that checks less than it claims is a cast.
- Test a command by running the CLI, as `src/cli.test.ts` does. To test one that calls an external program, make a folder of stubs the whole `PATH`, so that nothing real runs; for an HTTP API, start a `createServer()` in the test.
- Comments say why, never what.

## Things that surprise

- SIGINT and SIGTERM end the CLI at once: `catch`, `finally` and `exit` handlers don't run.
- `execFileSync()` fails with `ENOBUFS` when it has to return more than 1 MB. Raise `maxBuffer`, or stream.
- Node only strips types. It ignores `tsconfig.json` and runs everything else as written, so a decorator passes the type check and then fails.
- `target`, `lib` and `@types/node` match the oldest Node in `engines`. Raise all four together.
- npm skips releases younger than 7 days (`.npmrc`), so asking for a newer one fails with `ETARGET`. Take the version before it.
- oxlint reports the type errors too, through `oxlint-tsgolint`. There is no `tsc`.
