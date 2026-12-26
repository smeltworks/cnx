import {
  type ATN,
  type ATNState,
  RuleStartState,
  RuleStopState,
  RuleTransition,
  Token,
  type Transition,
} from "antlr4ng";

import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";
import TokenSamples from "./TokenSamples";

/** A place in a rule that reads a token or calls another rule. */
interface IStep {
  readonly state: ATNState;
  readonly transition: Transition;
}

/**
 * Short programs that use every part of a grammar, each token on its own line.
 *
 * They are written from the automaton ANTLR makes of the grammar, the one the
 * parser runs on, so a rule added to the grammar is in them and no list has to
 * grow with it. The automaton has a state for each place in a rule, and each of
 * its transitions reads a token, calls a rule, or only leads on.
 */
class GrammarPrograms {
  private readonly states: ATNState[];

  /** The shortest text of a rule from its start up to a state. */
  private readonly fromStart = new Map<ATNState, string>();

  /** The shortest text of a rule from a state to its end. */
  private readonly toEnd = new Map<ATNState, string>();

  constructor(
    automaton: ATN,
    private readonly ruleNames: readonly string[],
    private readonly startRule: number,
    private readonly tokenText: (type: number) => string,
  ) {
    this.states = automaton.states.filter((state) => state !== null);
    for (const state of this.states) {
      if (state instanceof RuleStartState) this.fromStart.set(state, "");
      if (state instanceof RuleStopState) this.toEnd.set(state, "");
    }
    let isShorter = true;
    while (isShorter) isShorter = this.shorten();
  }

  /** The programs of cnx, from the automaton its parser runs on. */
  static ofCnx(): GrammarPrograms {
    return new GrammarPrograms(
      CnxParser._ATN,
      CnxParser.ruleNames,
      CnxParser.RULE_program,
      TokenSamples.textOf,
    );
  }

  /**
   * Every rule, in every place that calls it, with each of its steps in front
   * of each step that can follow it, and as little as possible around them.
   * The shortest program comes first.
   */
  all(): string[] {
    const programs = new Set<string>();
    // What stands before and behind a rule in the first place that calls it.
    const around = new Map<number, readonly [string, string]>();
    const add = (rule: number, before: string, behind: string): void => {
      if (!around.has(rule)) around.set(rule, [before, behind]);
      for (const writing of this.writings(rule)) {
        programs.add(before + writing + behind);
      }
    };
    add(this.startRule, "", "");
    // The loop goes on over the rules it adds.
    for (const [rule, [before, behind]] of around) {
      for (const { state, transition } of this.stepsOf(rule)) {
        if (!(transition instanceof RuleTransition)) continue;
        add(
          transition.target.ruleIndex,
          before + this.fromStart.get(state)!,
          this.toEnd.get(transition.followState)! + behind,
        );
      }
    }
    return GrammarPrograms.shortestFirst([...programs]);
  }

  /**
   * Every kind of gap: two steps of which one can follow the other, and each
   * step that reads a token, with anything on the other side.
   *
   * The pairs alone leave tokens out. A step that calls a rule is met in the
   * rule's shortest text, so where a statement can stand, `forever` would never
   * be the token beside the gap.
   */
  gapKinds(): Set<string> {
    const kinds = new Set<string>();
    const add = (left: number | "start", from: ATNState): void => {
      const rule = this.ruleNames[from.ruleIndex];
      for (const { state } of GrammarPrograms.stepsFrom(from)) {
        kinds.add(GrammarPrograms.gapKind(rule, left, state.stateNumber));
      }
    };
    for (const state of this.states) {
      const isStart = state instanceof RuleStartState;
      if (isStart && state.ruleIndex === this.startRule) add("start", state);
      const rule = this.ruleNames[state.ruleIndex];
      for (const { transition } of GrammarPrograms.stepsAt(state)) {
        add(state.stateNumber, GrammarPrograms.after(transition));
        if (transition instanceof RuleTransition) continue;
        kinds.add(GrammarPrograms.gapKind(rule, "any", state.stateNumber));
        if (transition.label?.contains(Token.EOF)) continue;
        kinds.add(GrammarPrograms.gapKind(rule, state.stateNumber, "any"));
      }
    }
    return kinds;
  }

  /** Names a kind of gap by the states that read what is on its two sides. */
  static gapKind(
    rule: string,
    left: number | "start" | "any",
    right: number | "any",
  ): string {
    return `${rule} ${left} > ${right}`;
  }

  /** A rule, once with each of its steps in front of each that can follow. */
  private writings(rule: number): string[] {
    return this.stepsOf(rule).flatMap(({ state, transition }) => {
      const before = this.fromStart.get(state)!;
      const next = GrammarPrograms.after(transition);
      const [shortest] = this.textsOf(transition);
      return [
        ...this.textsOf(transition).map(
          (text) => before + text + this.toEnd.get(next)!,
        ),
        ...GrammarPrograms.stepsFrom(next).map(
          (step) =>
            before +
            shortest +
            this.textsOf(step.transition)[0] +
            this.toEnd.get(GrammarPrograms.after(step.transition))!,
        ),
      ];
    });
  }

  private stepsOf(rule: number): IStep[] {
    return this.states
      .filter((state) => state.ruleIndex === rule)
      .flatMap((state) => GrammarPrograms.stepsAt(state));
  }

  /**
   * What a transition can read, the shortest first: every token of a choice,
   * and of a rule its shortest text, which is none while it is not known.
   */
  private textsOf(transition: Transition): string[] {
    if (transition instanceof RuleTransition) {
      const text = this.toEnd.get(transition.target);
      return text === undefined ? [] : [text];
    }
    const tokens = transition.label?.toArray() ?? [];
    if (tokens.length === 0) return [""];
    return GrammarPrograms.shortestFirst(
      tokens.map((type) => `${this.tokenText(type)}\n`),
    );
  }

  /** One round over every transition; true when it found a shorter way. */
  private shorten(): boolean {
    let isShorter = false;
    const offer = (
      ways: Map<ATNState, string>,
      state: ATNState,
      first: string | undefined,
      second: string | undefined,
    ): void => {
      if (first === undefined || second === undefined) return;
      const known = ways.get(state)?.length ?? Infinity;
      if (first.length + second.length >= known) return;
      ways.set(state, first + second);
      isShorter = true;
    };
    for (const state of this.states) {
      for (const transition of GrammarPrograms.transitionsOf(state)) {
        const next = GrammarPrograms.after(transition);
        const [read] = this.textsOf(transition);
        offer(this.toEnd, state, read, this.toEnd.get(next));
        offer(this.fromStart, next, this.fromStart.get(state), read);
      }
    }
    return isShorter;
  }

  /** The steps that can come next, from a state of a rule. */
  private static stepsFrom(state: ATNState): IStep[] {
    const reached = new Set([state]);
    for (const from of reached) {
      for (const transition of GrammarPrograms.transitionsOf(from)) {
        if (!GrammarPrograms.isStep(transition)) reached.add(transition.target);
      }
    }
    return [...reached].flatMap((from) => GrammarPrograms.stepsAt(from));
  }

  private static stepsAt(state: ATNState): IStep[] {
    return GrammarPrograms.transitionsOf(state)
      .filter((transition) => GrammarPrograms.isStep(transition))
      .map((transition) => ({ state, transition }));
  }

  /** From its end, a rule leads back to every place that calls it: not here. */
  private static transitionsOf(state: ATNState): readonly Transition[] {
    return state instanceof RuleStopState ? [] : state.transitions;
  }

  private static isStep(transition: Transition): boolean {
    return transition instanceof RuleTransition || transition.label !== null;
  }

  private static after(transition: Transition): ATNState {
    return transition instanceof RuleTransition
      ? transition.followState
      : transition.target;
  }

  private static shortestFirst(texts: string[]): string[] {
    return texts.sort((a, b) => a.length - b.length);
  }
}

export default GrammarPrograms;
