import {
  CharStream,
  CommonTokenStream,
  type ParserRuleContext,
  type TerminalNode,
} from "antlr4ng";

import { CnxLexer } from "../../src/cnx/PARSE/2-Parse/grammar/CnxLexer";
import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";
import type IParsedGap from "../types/IParsedGap";
import GrammarPrograms from "./GrammarPrograms";

/**
 * The gaps of a text as the parser goes over them.
 *
 * The parser says itself which state of its automaton reads what stands on the
 * two sides, so this owes nothing to how `GrammarPrograms` walks the automaton,
 * and the two can be held against each other.
 */
class ParsedGaps {
  static read(text: string): IParsedGap[] {
    const lexer = new CnxLexer(CharStream.fromString(text));
    const parser = new CnxParser(new CommonTokenStream(lexer));
    parser.removeErrorListeners();
    const gaps: IParsedGap[] = [];
    // The state that read the last part of a rule so far.
    const last = new Map<ParserRuleContext, number>();
    // The gap behind the last token so far, named by that token alone.
    let behind: string | null = null;
    const add = (
      rule: ParserRuleContext | null,
      state: number,
      at: number,
    ): void => {
      if (rule === null) return;
      const left = last.get(rule) ?? (rule.parent === null ? "start" : null);
      last.set(rule, state);
      if (left === null) return;
      const name = CnxParser.ruleNames[rule.ruleIndex];
      gaps.push({ kind: GrammarPrograms.gapKind(name, left, state), at });
    };
    const addToken = ({ parent, symbol }: TerminalNode): void => {
      const rule = parent as ParserRuleContext;
      const at = symbol.tokenIndex;
      add(rule, parser.state, at);
      const name = CnxParser.ruleNames[rule.ruleIndex];
      const before = GrammarPrograms.gapKind(name, "any", parser.state);
      gaps.push({ kind: before, at });
      if (behind !== null) gaps.push({ kind: behind, at });
      behind = GrammarPrograms.gapKind(name, parser.state, "any");
    };
    parser.addParseListener({
      enterEveryRule: ({ parent, invokingState }) =>
        add(parent, invokingState, parser.getCurrentToken().tokenIndex),
      visitTerminal: addToken,
      visitErrorNode: () => {
        // A program that is rejected has no gaps to tell: it throws below.
      },
      exitEveryRule: () => {
        // The parser is past the rule then, and has told its last gap.
      },
    });
    parser.program();
    if (parser.numberOfSyntaxErrors === 0) return gaps;
    throw new Error(
      `The check itself is broken: cnx rejects the program ${JSON.stringify(text)}`,
    );
  }
}

export default ParsedGaps;
