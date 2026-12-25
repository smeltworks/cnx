import { join } from "node:path";

import { vi } from "vitest";

import type Transpiler from "../../src/cli/Transpiler";
import type IFileConfig from "../../src/cli/types/IFileConfig";
import type ITranspilerResult from "../../src/cli/types/ITranspilerResult";
import SourceModule from "../utils/SourceModule";
import type ISampledProgram from "./ISampledProgram";

type TServer = Pick<Transpiler, "transpile" | "isCppMode">;

interface IAnswer {
  readonly program: ISampledProgram;
  readonly result: ITranspilerResult;
  readonly mode: boolean | undefined;
  /**
   * All that a caller can read, each value by the path to it, written down
   * before the next run starts
   */
  readonly values: ReadonlyMap<string, string>;
}

/**
 * Transpiles each program twice in one process, on one server for each config,
 * and compares the two answers.
 *
 * The second round goes from the last program to the first. What the run just
 * before left behind is the same both times when the same program ran there.
 */
class RepeatedRuns {
  static async of(
    programs: readonly ISampledProgram[],
    serverFor: (config: IFileConfig) => TServer,
  ): Promise<{ first: IAnswer[]; changed: string[] }> {
    const servers = new Map<string, TServer>();
    const runEach = async (
      ordered: readonly ISampledProgram[],
    ): Promise<IAnswer[]> => {
      const answers: IAnswer[] = [];
      for (const program of ordered) {
        const key = JSON.stringify(program.config);
        const server = servers.get(key) ?? serverFor(program.config);
        servers.set(key, server);
        answers.push(await RepeatedRuns.run(program, server));
      }
      return answers;
    };
    const first = await runEach(programs);
    const second = await runEach([...programs].reverse());
    second.reverse();
    return {
      first,
      changed: first.flatMap((answer, index) =>
        RepeatedRuns.change(answer, second[index]),
      ),
    };
  }

  private static async run(
    program: ISampledProgram,
    server: TServer,
  ): Promise<IAnswer> {
    // Outside debug mode a run prints with this alone, and a server's log has it
    const printed: unknown[] = [];
    const warn = vi
      .spyOn(console, "warn")
      .mockImplementation((...line) => void printed.push(...line));
    const result = await server.transpile({
      kind: "source",
      source: program.source,
      sourcePath: join(SourceModule.rootDir, program.path),
    });
    warn.mockRestore();
    const mode = server.isCppMode();
    const values = new Map(
      Object.entries({ ...result, mode, printed }).flatMap(([field, value]) =>
        RepeatedRuns.valuesIn(value, field),
      ),
    );
    return { program, result, mode, values };
  }

  /** The first value that changed, or that only one of the answers has */
  private static change(first: IAnswer, second: IAnswer): string[] {
    const changed = [...first.values.keys(), ...second.values.keys()].find(
      (path) => first.values.get(path) !== second.values.get(path),
    );
    if (changed === undefined) return [];
    const [before, after] = [first, second].map(
      ({ values }) => values.get(changed) ?? "nothing",
    );
    return [`${first.program.path}: ${changed}: ${before} became ${after}`];
  }

  /**
   * Each value by the path to it: `files.0.code.4` is the fifth line of the
   * first file's code. A list and an object have a text of their own as well,
   * as an empty one is not the same as none. It comes after what they hold,
   * since a value says more about a change.
   */
  private static valuesIn(value: unknown, path: string): [string, string][] {
    const read = RepeatedRuns.opened(value);
    if (typeof read !== "object" || read === null) {
      // JSON has no text for `undefined`
      return [[path, JSON.stringify(read) ?? "undefined"]];
    }
    const own = Array.isArray(read)
      ? "a list"
      : `{ ${Object.keys(read).join(", ")} }`;
    return [
      ...Object.entries(read).flatMap(([key, part]) =>
        RepeatedRuns.valuesIn(part, `${path}.${key}`),
      ),
      [path, own],
    ];
  }

  /** What a Map or a Set holds, and the lines of a text that has several */
  private static opened(value: unknown): unknown {
    if (value instanceof Map || value instanceof Set) return [...value];
    return typeof value === "string" && value.includes("\n")
      ? value.split("\n")
      : value;
  }
}

export default RepeatedRuns;
