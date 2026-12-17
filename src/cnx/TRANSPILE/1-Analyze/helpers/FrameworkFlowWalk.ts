import type IFrameworkLoop from "../../../PARSE/2-Parse/types/IFrameworkLoop";
import type IFrameworkSwitch from "../../../PARSE/2-Parse/types/IFrameworkSwitch";
import type TFrameworkFlow from "../../../PARSE/2-Parse/types/TFrameworkFlow";
import type IFrameworkFlowHost from "../types/IFrameworkFlowHost";

/**
 * How many steps one walk may take. An unordered group walks its parts
 * again for each order, and a loop until it settles, so nesting multiplies
 * the steps: a body built to nest deep would otherwise hold the run.
 */
const STEPS = 200_000;

/**
 * ADR-015: each way through a framework's function, from the state it
 * starts in. Each call runs in the state every way to it may leave: where
 * ways meet their states join, a loop and a `goto` are walked until what
 * reaches them stops changing, and the parts of an unordered group may run
 * in any order. A null state is one no way reaches.
 */
class FrameworkFlowWalk<S> {
  private current: S | null = null;
  private readonly breaks: (S | null)[][] = [];
  private readonly continues: (S | null)[][] = [];
  /** For each switch being walked, the state its cases start in */
  private readonly cases: (S | null)[] = [];
  /** What each `goto` so far brings to its label */
  private readonly labels = new Map<string, S>();
  private grew = false;
  private steps = 0;

  private constructor(private readonly host: IFrameworkFlowHost<S>) {}

  /**
   * Walk `flow` from `entry`; false when the walk took every step it may
   * and stopped, with ways it did not walk
   */
  static run<S>(
    flow: TFrameworkFlow,
    entry: S,
    host: IFrameworkFlowHost<S>,
  ): boolean {
    const walk = new FrameworkFlowWalk(host);
    do {
      walk.grew = false;
      walk.current = entry;
      walk.flow(flow);
    } while (walk.grew && walk.steps <= STEPS);
    return walk.steps <= STEPS;
  }

  private flow(flow: TFrameworkFlow): void {
    // Past the last step, nothing more is walked
    if (++this.steps > STEPS) return;
    switch (flow.kind) {
      case "call":
        if (this.current !== null) {
          this.current = this.host.call(flow, this.current);
        }
        return;
      case "sequence":
        for (const part of flow.parts) this.flow(part);
        return;
      case "choice":
        this.choice(flow.parts);
        return;
      case "unordered":
        this.unordered(flow.parts);
        return;
      case "loop":
        this.loop(flow);
        return;
      case "switch":
        this.switchOf(flow);
        return;
      case "break":
        this.leave(this.breaks);
        return;
      case "continue":
        this.leave(this.continues);
        return;
      case "end":
        this.current = null;
        return;
      case "case":
        this.current = this.join([this.current, this.cases.at(-1) ?? null]);
        return;
      case "goto":
        this.jump(flow.label);
        return;
      case "label":
        this.current = this.join([
          this.current,
          this.labels.get(flow.label) ?? null,
        ]);
    }
  }

  private join(states: readonly (S | null)[]): S | null {
    const reaching = states.filter((state) => state !== null);
    if (reaching.length <= 1) return reaching[0] ?? null;
    return this.host.join(reaching);
  }

  private same(a: S | null, b: S | null): boolean {
    if (a === null || b === null) return a === b;
    return this.host.same(a, b);
  }

  /** The state `flow` ends in from `state` */
  private from(state: S | null, flow: TFrameworkFlow): S | null {
    this.current = state;
    this.flow(flow);
    return this.current;
  }

  private choice(parts: readonly TFrameworkFlow[]): void {
    const entry = this.current;
    this.current = this.join(parts.map((part) => this.from(entry, part)));
  }

  /**
   * Each part runs once, in any order. A part runs where any other may have
   * run before it. A part leaves what it changes changed unless another
   * changes it after, so the group ends where the orders that run each part
   * last end.
   */
  private unordered(parts: readonly TFrameworkFlow[]): void {
    const entry = this.current;
    if (entry === null) return;
    const ends = parts.map((part) => this.from(entry, part));
    for (const [index, part] of parts.entries()) {
      const before = this.join([
        entry,
        ...ends.filter((_, other) => other !== index),
      ]);
      if (!this.same(before, entry)) this.from(before, part);
    }
    this.current = this.join(
      parts.map((last, index) => {
        this.current = entry;
        for (const part of parts.filter((_, other) => other !== index)) {
          this.flow(part);
        }
        this.flow(last);
        return this.current;
      }),
    );
  }

  /** Round the loop until the state its body starts in stops changing */
  private loop(loop: IFrameworkLoop): void {
    let head = this.current;
    for (;;) {
      const exits: (S | null)[] = [];
      this.breaks.push([]);
      this.continues.push([]);
      this.current = head;
      if (loop.testFirst) this.test(loop, exits);
      this.flow(loop.body);
      this.current = this.join([this.current, ...(this.continues.pop() ?? [])]);
      this.flow(loop.step);
      if (!loop.testFirst) this.test(loop, exits);
      const breaks = this.breaks.pop() ?? [];
      const next = this.join([head, this.current]);
      if (this.same(next, head)) {
        this.current = this.join([...exits, ...breaks]);
        return;
      }
      head = next;
    }
  }

  private test(loop: IFrameworkLoop, exits: (S | null)[]): void {
    if (loop.test === null) return;
    this.flow(loop.test);
    exits.push(this.current);
  }

  private switchOf(matched: IFrameworkSwitch): void {
    const entry = this.current;
    this.cases.push(entry);
    this.breaks.push([]);
    this.current = null;
    this.flow(matched.body);
    this.cases.pop();
    const breaks = this.breaks.pop() ?? [];
    this.current = this.join([
      this.current,
      ...breaks,
      matched.matchesNoCase ? entry : null,
    ]);
  }

  private leave(targets: (S | null)[][]): void {
    targets.at(-1)?.push(this.current);
    this.current = null;
  }

  /** A `goto`: its label is reached by what it brings, and the walk goes round again while that grows */
  private jump(label: string): void {
    const held = this.labels.get(label) ?? null;
    const joined = this.join([held, this.current]);
    if (joined !== null && !this.same(joined, held)) {
      this.labels.set(label, joined);
      this.grew = true;
    }
    this.current = null;
  }
}

export default FrameworkFlowWalk;
