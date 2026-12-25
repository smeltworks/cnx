/**
 * The programs the formatter check writes from the parser's automaton: first
 * for a grammar small enough to list them all by hand, then for cnx.
 */
import {
  ATN,
  type ATNState,
  AtomTransition,
  BasicState,
  EpsilonTransition,
  IntervalSet,
  RuleStartState,
  RuleStopState,
  RuleTransition,
  SetTransition,
  Token,
} from "antlr4ng";
import { describe, expect, it } from "vitest";

import GrammarPrograms from "../format-fidelity/GrammarPrograms";
import ParsedGaps from "../format-fidelity/ParsedGaps";
import SourceTokens from "../format-fidelity/SourceTokens";
import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

const NAME = 1;
const STAR = 2;
const OPEN = 3;
const CLOSE = 4;

/** `list: item* EOF;` and `item: (NAME | STAR) | OPEN item CLOSE;`. */
function smallAutomaton(): ATN {
  const automaton = new ATN(ATN.PARSER, CLOSE);
  const add = <T extends ATNState>(state: T, rule: number): T => {
    state.ruleIndex = rule;
    automaton.addState(state);
    return state;
  };
  const list = add(new RuleStartState(), 0);
  const listEnd = add(new RuleStopState(), 0);
  const loop = add(new BasicState(), 0);
  const eachItem = add(new BasicState(), 0);
  const endOfFile = add(new BasicState(), 0);
  const item = add(new RuleStartState(), 1);
  const itemEnd = add(new RuleStopState(), 1);
  const plain = add(new BasicState(), 1);
  const open = add(new BasicState(), 1);
  const inside = add(new BasicState(), 1);
  const close = add(new BasicState(), 1);
  automaton.ruleToStartState = [list, item];
  automaton.ruleToStopState = [listEnd, itemEnd];

  list.addTransition(new EpsilonTransition(loop));
  loop.addTransition(new EpsilonTransition(eachItem));
  loop.addTransition(new EpsilonTransition(endOfFile));
  eachItem.addTransition(new RuleTransition(item, 1, 0, loop));
  endOfFile.addTransition(new AtomTransition(listEnd, Token.EOF));
  item.addTransition(new EpsilonTransition(plain));
  item.addTransition(new EpsilonTransition(open));
  plain.addTransition(new SetTransition(itemEnd, IntervalSet.of(NAME, STAR)));
  open.addTransition(new AtomTransition(inside, OPEN));
  inside.addTransition(new RuleTransition(item, 1, 0, close));
  close.addTransition(new AtomTransition(itemEnd, CLOSE));
  // As ANTLR does: a rule's end leads back to every place that calls it.
  itemEnd.addTransition(new EpsilonTransition(loop));
  itemEnd.addTransition(new EpsilonTransition(close));
  return automaton;
}

const SMALL_TEXTS = ["", "name", "*", "(", ")"];

describe("GrammarPrograms, of a small grammar", () => {
  const programs = new GrammarPrograms(
    smallAutomaton(),
    ["list", "item"],
    0,
    (type) => SMALL_TEXTS[Math.max(type, 0)],
  );

  it("writes each step before each step that can follow, in every place", () => {
    // Every token is on a line of its own, and here on one line for all
    const written = programs
      .all()
      .map((program) => program.trimEnd().replaceAll("\n", " "));

    // The shortest first, so that the first failure shown is a small one
    expect(written).toEqual([
      "",
      // An item in a list: one, one behind another, the other token of the
      // choice, and an item in brackets
      "*",
      "* *",
      "name",
      "( * )",
      // An item in brackets, which is the other place that names one
      "( name )",
      "( ( * ) )",
    ]);
  });

  it("names every kind of gap by the states that read its two sides", () => {
    expect(programs.gapKinds()).toEqual(
      new Set([
        "list start > 3",
        "list start > 4",
        "list 3 > 3",
        "list 3 > 4",
        "item 8 > 9",
        "item 9 > 10",
        // And every token by itself: the end of the file, `name` or `*`, and
        // the two brackets, which stand next to a rule everywhere
        "list any > 4",
        "item any > 7",
        "item 7 > any",
        "item any > 8",
        "item 8 > any",
        "item any > 10",
        "item 10 > any",
      ]),
    );
  });
});

describe("GrammarPrograms, of cnx", () => {
  const programs = GrammarPrograms.ofCnx();
  const kinds = programs.gapKinds();
  const texts = programs.all();

  it("writes every token the parser can read", () => {
    const written = new Set(
      texts.flatMap((text) => SourceTokens.read(text).map(({ type }) => type)),
    );
    const readable = new Set(
      CnxParser._ATN.states.flatMap((state) =>
        (state?.transitions ?? []).flatMap(
          (step) => step.label?.toArray() ?? [],
        ),
      ),
    );

    expect(readable.size).toBeGreaterThan(100);
    expect([...readable].filter((type) => !written.has(type))).toEqual([]);
  });

  it("writes every kind of gap, and the parser finds no other", () => {
    // The parser reads each text itself. Where two rules accept one text it
    // takes the first, and the gaps of the second would be in no program.
    const read = new Set(
      texts.flatMap((text) => ParsedGaps.read(text).map(({ kind }) => kind)),
    );

    expect(kinds.size).toBeGreaterThan(300);
    expect([...kinds].filter((kind) => !read.has(kind))).toEqual([]);
    expect([...read].filter((kind) => !kinds.has(kind))).toEqual([]);
  });
});
