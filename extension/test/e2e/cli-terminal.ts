import { spawn } from "node:child_process";
import path from "node:path";

import { exitStatus } from "code-checks/values/processes";
import type { ExitStatus } from "code-checks/values/processes";

export function cliTerminalOf(bin: string, env: NodeJS.ProcessEnv) {
  return function openCliTerminal(...args: string[]) {
    const child = spawn(
      "/bin/sh",
      ["-c", 'cat | exec script -q /dev/null "$@"', "sh", bin, ...args],
      {
        cwd: path.dirname(bin),
        env,
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let screen = "";
    let cursor = 0;
    child.stdout.on("data", (d: Buffer) => (screen += d.toString()));
    child.stderr.on("data", (d: Buffer) => (screen += d.toString()));
    const exited = new Promise<ExitStatus | null>((resolve) =>
      child.once("exit", (code) =>
        resolve(code === null ? null : exitStatus.of(code)),
      ),
    );
    return {
      get screen() {
        return screen;
      },
      async expect(text: string) {
        for (let i = 0; i < 750; i++) {
          const at = screen.indexOf(text, cursor);
          if (at >= 0) {
            cursor = at + text.length;
            return;
          }
          await new Promise((r) => setTimeout(r, 20));
        }
        throw new Error(
          `CLI 화면에 "${text}" 가 없음:\n${screen.slice(cursor)}`,
        );
      },
      type(line: string) {
        child.stdin.write(`${line}\r`);
      },
      exit() {
        child.stdin.end();
        return exited;
      },
    };
  };
}
