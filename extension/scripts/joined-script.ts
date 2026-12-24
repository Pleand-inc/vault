import { build } from "rolldown";
import type { InputOptions } from "rolldown";

export const endAtAnImportThatIsNotThere = {
  onLog: (level, log, handle) =>
    handle(log.code === "UNRESOLVED_IMPORT" ? "error" : level, log),
} satisfies InputOptions;

export async function joinedScriptOf(source: string) {
  const {
    output: [script],
  } = await build({
    ...endAtAnImportThatIsNotThere,
    input: source,
    write: false,
    output: { format: "iife" },
  });
  return script.code;
}
