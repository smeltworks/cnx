#!/usr/bin/env tsx
/**
 * Format fidelity (#1364): formatting a program keeps the program, and gives it
 * the same layout whatever blanks its author typed.
 *
 *   CANONICAL    However a text is laid out, one and the same text comes out.
 *                Formatted again, it stays as it is.
 *   COMMENTS     Every token and every comment comes out as it went in, in the
 *                same order, wherever the grammar lets a comment stand.
 *   ACCEPTANCE   The formatter takes what the parser takes, and refuses a file
 *                that the parser rejects, with the parser's error.
 *   EXEMPTIONS   Prettier leaves out the files the parser rejects, and nothing
 *                else.
 *
 * Two kinds of text are laid out anew, formatted and compared:
 *
 * - Every .cnx file git tracks, with a line break in every gap. What comes out
 *   has to be the file, so one that is not formatted fails here too.
 * - Short programs, written from the automaton the parser itself runs on. They
 *   hold every gap the grammar has between two parts of a rule, and the gaps on
 *   both sides of every place where a rule reads a token: once as they are, and
 *   once for each sample of what can stand in that gap, a comment or a blank line.
 *   Where a rule reads one of several tokens, as `+` or `-`, each of them is in a
 *   program, and the samples stand beside the shortest. A directive is one token.
 *   That includes the value or the parameters of a `#define`, which cnx rejects
 *   later, and a comment behind those is a part of the token.
 *
 * Two things in a layout are the author's to choose, and every layout of this
 * check keeps them: a blank line, and whether a comment is on the line of the
 * code before it. The formatter has to leave the comment there, or below it. Of a
 * blank line it may keep one or none, and nothing else may change with it, except
 * that a list which keeps one is broken over several lines. A formatter that reads
 * anything else from the blanks fails, so a third such choice is a decision about
 * the style and not a repair of the check.
 *
 * Not asked here, because another check has the answer:
 *
 * - Does a committed file stay as it is when it is formatted as it is? That is
 *   `npm run prettier:check`. Here the file is formatted from another layout.
 * - Is it the layout cnx wants? The tests in prettier-plugin/tests say what one
 *   looks like. Here it has to be the same every time, and a committed file has
 *   to keep its own. A line that breaks elsewhere in every layout passes, if no
 *   committed file has such a line.
 * - Does a program still generate the same code? The transpiler is not run. It
 *   works on the tokens and the comments, which are compared here. The layout
 *   only gives it the lines and the quotes in its messages, and the blanks at the
 *   end of a `//` comment, which it copies. What the committed text generates,
 *   `npm test` compares with a snapshot. That leaves out the files no fixture
 *   includes, such as the examples.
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

import FidelityCheck from "./format-fidelity/FidelityCheck";
import GrammarPrograms from "./format-fidelity/GrammarPrograms";
import CheckOutcome from "./utils/CheckOutcome";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const check = new FidelityCheck(rootDir, GrammarPrograms.ofCnx());
CheckOutcome.report(await check.outcome());
