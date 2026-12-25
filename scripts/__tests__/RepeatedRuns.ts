import { join } from "node:path";

import { vi } from "vitest";

import type Transpiler from "../../src/cli/Transpiler";
import type IFileConfig from "../../src/cli/types/IFileConfig";
import type ITranspilerResult from "../../src/cli/types/ITranspilerResult";
import TestUtils from "../test-utils";
import SourceModule from "../utils/SourceModule";
import type ISampledProgram from "./ISampledProgram";

type TServer = Pick<Transpiler, "transpile" | "isCppMode">;

interface IAnswer {
  readonly program: ISampledProgram;
  readonly result: ITranspilerResult;
  readonly mode: boolean | undefined;
  /** All that a caller can read, written down before the next run starts */
  readonly text: string;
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
    const text = RepeatedRuns.textOf({ ...result, mode, printed });
    return { program, result, mode, text };
  }

  private static change(first: IAnswer, second: IAnswer): string[] {
    const line = TestUtils.firstDifference(first.text, second.text);
    if (line === null) return [];
    const { expected, actual } = line;
    return [
      `${first.program.path}: ${expected.trim()} became ${actual.trim()}`,
    ];
  }

  /** Each value and each line of code on a line of its own, to show a difference */
  private static textOf(answer: unknown): string {
    return JSON.stringify(
      answer,
      (_key, value: unknown) => {
        // JSON leaves it out, and the change would be read off the line after it
        if (value === undefined) return "(undefined)";
        if (value instanceof Map || value instanceof Set) return [...value];
        return typeof value === "string" && value.includes("\n")
          ? value.split("\n")
          : value;
      },
      2,
    );
  }
}

export default RepeatedRuns;
