// Loaded before every test file via `[test] preload` in bunfig.toml.
//
// oxlint's jest rules (`valid-expect`, `expect-expect`) don't see `bun:test` imports, so
// nothing statically catches a test that asserts nothing: `expect(value)` with no matcher,
// a test body with no `expect` at all, or an assertion parked in a branch the test never
// enters. `expect.hasAssertions()` catches all three at runtime instead, because Bun counts
// matcher calls rather than `expect()` calls.
//
// It enforces a minimum, not a contract: one matcher satisfies it, so a passing assertion
// still hides a second one that never ran. See Known gaps in AGENTS.md.
import { beforeEach, expect } from "bun:test";

beforeEach(() => {
  expect.hasAssertions();
});
