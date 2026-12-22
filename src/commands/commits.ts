import { command, integer, text } from "../command.ts";
import { capture, exec } from "../exec.ts";

export const commits = command({
  summary: "List recent commits",
  args: { ref: { type: text, default: "HEAD", help: "branch, tag or commit to start from" } },
  options: {
    limit: { type: integer, default: 10, help: "how many to list" },
    fetch: { help: "fetch from the remotes first" },
    json: { help: "print JSON" },
  },
  async run({ ref, limit, fetch, json }) {
    if (fetch) await exec("git", ["fetch", "--all"]);
    const options = [`--max-count=${limit}`, "--format=%h%x09%s"];
    const log = await capture("git", ["log", ...options, "--end-of-options", ref, "--"]);
    return json ? JSON.stringify(parse(log)) : log;
  },
});

function parse(log: string) {
  const lines = log.split("\n").filter((line) => line !== "");
  return lines.map((line) => {
    const [hash, ...subject] = line.split("\t");
    return { hash, subject: subject.join("\t") };
  });
}
