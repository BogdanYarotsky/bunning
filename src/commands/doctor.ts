import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

export function doctor(args: string[]): void {
  const { values } = parseArgs({
    args,
    options: { tool: { type: "string", multiple: true, default: ["git", "node"] } },
  });
  for (const tool of values.tool) {
    const version = execFileSync(tool, ["--version"], { encoding: "utf8" });
    console.log(`${tool}: ${version.trim()}`);
  }
}
