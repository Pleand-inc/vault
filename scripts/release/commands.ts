import { execFileSync } from "node:child_process";

const longestOutput = 1 << 26;

export const outputOf = (program: string, words: string[]) =>
  execFileSync(program, words, {
    encoding: "utf8",
    maxBuffer: longestOutput,
    stdio: ["ignore", "pipe", "inherit"],
  });

export function variable(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`the variable ${name} is missing`);
  return value;
}

export async function runTheStep(step: () => void | Promise<void>) {
  try {
    await step();
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    console.error(`::error::${message.replaceAll("\n", "%0A")}`);
    process.exitCode = 1;
  }
}
