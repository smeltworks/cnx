#!/usr/bin/env tsx
/**
 * Format fidelity (#1364): formatting a program keeps the program, and gives it
 * the same layout whatever blanks its author typed.
 *
 *   CANONICAL    However a text is laid out, one and the same text comes out.
 *   COMMENTS     Every token and every comment comes out as it went in, in the
 *                same order, wherever the grammar lets a comment stand.
 *   ACCEPTANCE   The formatter takes what the parser takes, and nothing else.
 *   EXEMPTIONS   Prettier leaves out the files the parser rejects, and no other.
 *
 * Two kinds of text are laid out anew, formatted and compared:
 *
 * - Every .cnx file git tracks, with a line break in every gap. What comes out
 *   has to be the file.
 * - Short programs, written from the automaton the parser itself runs on. They
 *   hold every gap the grammar has between two parts of a rule, once as they
 *   are and once for each way to write a comment in that gap.
 *
 * Two things in a layout are the author's to choose, and every layout of this
 * check keeps them: a blank line, and whether a comment is on the line of the
 * token before it. One layout adds blank lines. The formatter may keep one in a
 * place, or none, and nothing else may change with it. A formatter that reads
 * anything else from the blanks fails, so a third such choice is a decision
 * about the style and not a repair of the check.
 *
 * Not asked here, because another check has the answer:
 *
 * - Is a committed file formatted, and does it stay so when it is formatted
 *   again? `npm run prettier:check` formats it as it is, and that is both. A
 *   generated program is not formatted again either: what a second run would
 *   change depends on the blanks, and the layouts show that.
 * - Is it the layout cnx wants? The tests in prettier-plugin/tests say what one
 *   looks like. Here it has to be the same every time, and a committed file has
 *   to keep its own. A line that breaks elsewhere in every layout passes, if no
 *   committed file has such a line.
 * - Does a program still generate the same code? The transpiler is not run. It
 *   reads tokens and comments, which are compared here, and not the layout, which
 *   shows only in the positions and the lines its messages quote. What the
 *   committed text generates, `npm test` compares with a snapshot. That leaves
 *   out the files no fixture includes, such as the examples.
 * - Does one run leave something behind for the next one in the same process?
 *   That is scripts/__tests__/repeated-runs.test.ts.
 *
 * After a change to the formatter, build it with `npm run plugin:build`, which is
 * what Prettier loads, and run this before `prettier --write`. Once the damage is
 * in the committed text, that text is what the files are compared with, and of
 * what is lost there only the snapshots of `npm test` can tell.
 */

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Options } from "prettier";

import { CnxParser } from "../src/cnx/PARSE/2-Parse/grammar/CnxParser";
import CommentPlaces from "./format-fidelity/CommentPlaces";
import CommittedFiles from "./format-fidelity/CommittedFiles";
import ConfiguredFormatter from "./format-fidelity/ConfiguredFormatter";
import FidelityReport from "./format-fidelity/FidelityReport";
import FormatJudge from "./format-fidelity/FormatJudge";
import GrammarPrograms from "./format-fidelity/GrammarPrograms";
import TextLayouts from "./format-fidelity/TextLayouts";
import TokenSamples from "./format-fidelity/TokenSamples";
import type IFidelityProblem from "./types/IFidelityProblem";
import type ITextLayout from "./types/ITextLayout";
import CheckOutcome from "./utils/CheckOutcome";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");

/** What is wrong with a program that is formatted like a file at the root. */
function programProblem(
  layouts: readonly ITextLayout[],
  options: Options = {},
): (program: string) => Promise<IFidelityProblem | null> {
  const formatter = new ConfiguredFormatter(rootDir, "program.cnx", options);
  const judge = new FormatJudge((text) => formatter.format(text));
  return async (program) => {
    const problem = await judge.program(program, layouts);
    return problem && FidelityReport.withTexts(problem);
  };
}

async function main(): Promise<number> {
  const grammar = new GrammarPrograms(
    CnxParser._ATN,
    CnxParser.ruleNames,
    CnxParser.RULE_program,
    TokenSamples.textOf,
  );
  const programs = grammar.all();
  const commented = CommentPlaces.write(programs, grammar.gapKinds());
  const files = new CommittedFiles(rootDir);
  return CheckOutcome.report(
    FidelityReport.outcome([
      // In a line of one character, whatever can break has to.
      await FidelityReport.part(
        "generated programs",
        programs,
        programProblem(TextLayouts.ALL, { printWidth: 1 }),
      ),
      await FidelityReport.part(
        "generated programs with a comment",
        commented,
        programProblem(TextLayouts.ADDING_NO_BLANK_LINE),
      ),
      await FidelityReport.part("committed files", files.list(), (file) =>
        files.problem(file),
      ),
    ]),
  );
}

process.exit(await main());
