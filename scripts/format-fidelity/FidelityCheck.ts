import type { Options } from "prettier";

import type ICheckOutcome from "../types/ICheckOutcome";
import type IFidelityProblem from "../types/IFidelityProblem";
import type ITextLayout from "../types/ITextLayout";
import CommentPlaces from "./CommentPlaces";
import CommittedFiles from "./CommittedFiles";
import ConfiguredFormatter from "./ConfiguredFormatter";
import FidelityReport from "./FidelityReport";
import FormatJudge from "./FormatJudge";
import type GrammarPrograms from "./GrammarPrograms";
import TextLayouts from "./TextLayouts";

/**
 * Puts the parts of the check together: which texts the formatter gets, at which
 * width, and in which layouts. Each part shows what the others do not.
 */
class FidelityCheck {
  constructor(
    private readonly rootDir: string,
    private readonly grammar: Pick<GrammarPrograms, "all" | "gapKinds">,
  ) {}

  async outcome(): Promise<ICheckOutcome> {
    const programs = this.grammar.all();
    const commented = CommentPlaces.write(programs, this.grammar.gapKinds());
    const files = new CommittedFiles(this.rootDir);
    return FidelityReport.outcome([
      // In a line of one character, whatever can break has to.
      await FidelityReport.part(
        "generated programs",
        programs,
        this.programProblem(TextLayouts.ALL, { printWidth: 1 }),
      ),
      await FidelityReport.part(
        "generated programs with a comment or a blank line",
        commented,
        this.programProblem(TextLayouts.ADDING_NO_BLANK_LINE),
      ),
      await FidelityReport.part("committed files", files.list(), (file) =>
        files.problem(file),
      ),
    ]);
  }

  /** What is wrong with a program that is formatted like a file at the root. */
  private programProblem(
    layouts: readonly ITextLayout[],
    options: Options = {},
  ): (program: string) => Promise<IFidelityProblem | null> {
    const formatter = new ConfiguredFormatter(
      this.rootDir,
      "program.cnx",
      options,
    );
    const judge = new FormatJudge((text) => formatter.format(text));
    return async (program) => {
      const problem = await judge.program(program, layouts);
      return problem && FidelityReport.withTexts(problem);
    };
  }
}

export default FidelityCheck;
