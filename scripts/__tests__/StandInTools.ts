/**
 * Stands in for the four analysis tools: each reads the files it is given, and
 * finds in their text what the tests put there. A finding only counts when the
 * option is given that makes it count for the real tool.
 */
import { readFileSync, statSync, writeFileSync } from "node:fs";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import type TAnalysisTool from "../types/TAnalysisTool";
import CLANG_ERRORS from "../validate-c/CLANG_ERRORS";
import StandIns from "./StandIns";

/** The dump of `static int *p = {0};`, as cppcheck 2.13 writes it. */
const NULL_POINTER = [
  ...["p", "=", "{", "0", "}"].map((text, index) =>
    [
      `<token str="${text}" file="probe.c" linenr="1" column="${index + 1}"`,
      text === "p" ? ' variable="v1"' : "",
      text === "0" ? ' isInt="true"' : "",
      "/>",
    ].join(""),
  ),
  '<var id="v1" isPointer="true" isArray="false"/>',
].join("\n");

class StandInTools {
  /** Text that a tool finds something in, and what it then prints. */
  static readonly FAULTS: Readonly<Record<TAnalysisTool, string>> = {
    cppcheck: "int read = (int[]){1}[2]; // BROKEN for cppcheck",
    "clang-tidy": "word x; // BROKEN for clang-tidy",
    misra: "void undeclared(void) {}",
    flawfinder: "strcpy(to, from);",
  };

  /** How a tool ends that finds what is in the files. */
  static endOf(args: readonly string[], command: string): IExecFailure | null {
    switch (command) {
      case "clang-tidy":
        return StandInTools.clangTidy(args[0]!, args);
      case "flawfinder":
        return StandInTools.batch("flawfinder", args, "--error-level=3");
      case "cppcheck":
        return args.includes("--addon=misra")
          ? StandInTools.misra(args.at(-1)!)
          : StandInTools.batch("cppcheck", args, "--error-exitcode=1");
      default:
        throw new Error(`nothing stands in for ${command}`);
    }
  }

  /** The dump that cppcheck writes beside a file for its addon. */
  static dump(file: string): string {
    return [
      "<dumps>",
      `<file index="0" name="${file}"/>`,
      '<dump cfg="">',
      ...(readFileSync(file, "utf-8").includes("*p = {0};")
        ? [NULL_POINTER]
        : []),
      "</dump>",
      "</dumps>",
    ].join("\n");
  }

  private static misra(file: string): IExecFailure | null {
    writeFileSync(`${file}.dump`, StandInTools.dump(file), "utf-8");
    return StandInTools.has("misra", file)
      ? StandIns.end({
          status: 1,
          stderr: `${file}:1:1: style: misra violation [misra-c2012-8.4]`,
        })
      : null;
  }

  /** It knows how wide an `int` is, as it does when it has the target. */
  private static clangTidy(
    file: string,
    args: readonly string[],
  ): IExecFailure | null {
    const text = readFileSync(file, "utf-8");
    const width = /== (\d+), "int_bits"/.exec(text);
    const isRight =
      (width === null || ["16", "32"].includes(width[1]!)) &&
      !Object.entries(CLANG_ERRORS).some(
        ([name, line]) =>
          text.includes(line) && args.includes(`-Werror=${name}`),
      );
    if (isRight && !StandInTools.has("clang-tidy", file)) return null;
    return StandIns.end({
      status: 1,
      stdout: `${file}:1:1: error: it is broken [clang-diagnostic-error]`,
      stderr: "1 error generated.",
    });
  }

  private static batch(
    tool: TAnalysisTool,
    args: readonly string[],
    counts: string,
  ): IExecFailure | null {
    const broken = args.filter(
      (path) =>
        path.startsWith("/") &&
        statSync(path, { throwIfNoEntry: false })?.isFile() === true &&
        (StandInTools.has(tool, path) ||
          (tool === "cppcheck" && StandInTools.isCppcheckFault(path, args))),
    );
    if (broken.length === 0 || !args.includes(counts)) return null;
    return StandIns.end({
      status: 1,
      stderr: broken.map((path) => `${path}:1: a finding`).join("\n"),
    });
  }

  /** The faults that cppcheck's control gives it. */
  private static isCppcheckFault(
    file: string,
    args: readonly string[],
  ): boolean {
    const text = readFileSync(file, "utf-8");
    const warns = args.some((option) => /^--enable=.*\bwarning\b/.test(option));
    return (
      text.includes("cells[2];") || (warns && text.includes("sizeof(size"))
    );
  }

  private static has(tool: TAnalysisTool, file: string): boolean {
    return readFileSync(file, "utf-8").includes(StandInTools.FAULTS[tool]);
  }
}

export default StandInTools;
