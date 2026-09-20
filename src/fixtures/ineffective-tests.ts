// Fixtures for src/test-preload.test.ts. Each test here asserts nothing, so the
// assertion guard in src/test-preload.ts must reject all three.
//
// The filename deliberately lacks `.test`/`.spec`, so `bun test` does not collect it;
// the regression test runs it by explicit path (`bun test ./src/fixtures/...`).
import { expect, test } from "bun:test";

// Opaque to the type checker, so the cases below read as real tests instead of
// being narrowed to literals.
function two(): number {
  return Number("2");
}

test("expect without a matcher", () => {
  expect(two());
});

test("no expect at all", () => {
  String(two());
});

test("assertion in a branch never entered", () => {
  const n = two();
  if (n === 99) {
    expect(n).toBe(2);
  }
});
