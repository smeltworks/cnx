import Termination from "./Termination";
import WrittenFields from "../../../utils/WrittenFields";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type TStatement from "../../../types/syntax/TStatement";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";

type TForStatement = Extract<TStatement, { kind: "for" }>;
type TSubscript = Extract<TPostfixOpSyntax, { kind: "subscript" }>;

/** Each length property a loop's bound counts a place by, and whether it counts bits or characters rather than elements */
const COUNTS: ReadonlyMap<string, boolean> = new Map([
  ["type_element_count", false],
  ["type_bit_length", true],
  ["capacity", true],
]);

/** A `for` loop's counter: it starts at 0 and runs while below `bound` */
interface ILoopCounter {
  readonly name: string;
  /** The counter as the condition names it */
  readonly at: Extract<TExpression, { kind: "identifier" }>;
  readonly bound: TExpression;
}

/** A place a loop body writes: the chain, and the subscripts that reach every element */
interface IElementWrite<TPlace> {
  readonly place: TPlace;
  readonly every: ReadonlySet<TPostfixOpSyntax>;
  /** The write as written, every-element subscripts as `[*]`, to compare two */
  readonly id: string;
}

/**
 * A struct or array initializer a loop body stores, which a path through
 * the body may end with: it leaves out what it does not name, except the
 * members a later statement of its block certainly writes again
 */
interface ILeftOutWrite<TPlace> {
  readonly place: TPlace;
  readonly value: TExpression;
  /** The members, under the place, written after it on every path */
  readonly redefined: readonly string[];
}

/** What `ElementLoops` asks of the walk that holds it */
interface IElementLoopHost<TPlace> {
  /** The variable a chain names, with the operations after it */
  placeOf(chain: TExpression): TPlace | null;
  opsOf(place: TPlace): readonly TPostfixOpSyntax[];
  /** `place` and `ops` as cnx writes them, the variable's binding included */
  idOf(place: TPlace, ops: readonly TPostfixOpSyntax[]): string;
  /** The dimension subscript `op` of `place` indexes */
  dimensionAt(place: TPlace, op: TPostfixOpSyntax): number | string | undefined;
  /** Whether subscript `op` of `place` names bits or characters, not elements */
  holdsUnitsAt(place: TPlace, op: TPostfixOpSyntax): boolean;
  /** Whether a switch's subject can match no case */
  matchesNoCase(statement: Extract<TStatement, { kind: "switch" }>): boolean;
  /** Whether `loop`'s walk found the counter written in its body */
  counterWrittenIn(loop: TForStatement): boolean;
  /** `expression`'s value when it folds to a whole number, else null */
  constantOf(expression: TExpression): number | null;
}

/**
 * ADR-015: the one loop form that defines every element of an array. Its
 * counter starts at 0 and steps by 1 while below the element count, nothing
 * in its body writes the counter, and every path through its body writes
 * the element at the counter. A loop of that form inside another writes,
 * for the outer loop, every element of its dimension.
 */
class ElementLoops<TPlace> {
  constructor(private readonly host: IElementLoopHost<TPlace>) {}

  /** `for (i <- 0; i < N; ...)`'s counter, whatever its step */
  static counterOf(loop: TForStatement): ILoopCounter | null {
    const init = loop.init;
    const condition = loop.condition;
    if (!init || !condition) return null;
    // `i +<- 0` adds zero: only a plain `<-` sets the counter to zero
    if (init.kind === "assignment" && init.operator !== "<-") return null;
    const start = init.kind === "assignment" ? init.value : init.initializer;
    if (!ElementLoops.isLiteral(start, /^0$/)) return null;
    if (
      condition.kind !== "binary" ||
      condition.operators.length !== 1 ||
      condition.operators[0] !== "<"
    ) {
      return null;
    }
    const left = condition.operands[0];
    const name = ElementLoops.counterName(init);
    if (left.kind !== "identifier" || left.name !== name) return null;
    return { name, at: left, bound: condition.operands[1] };
  }

  /** The name a loop's start declares or assigns, when it names one */
  private static counterName(
    init: NonNullable<TForStatement["init"]>,
  ): string | null {
    if (init.kind === "variableDeclaration") return init.name;
    return init.target.kind === "identifier" ? init.target.name : null;
  }

  /**
   * Whether the body runs at least once: a bound that folds to a number
   * above 0, or a count no place has below 1 (`countOf`)
   */
  runsOnce(counter: ILoopCounter): boolean {
    const value = this.host.constantOf(counter.bound);
    if (value !== null) return value > 0;
    return ElementLoops.countOf(counter.bound) !== null;
  }

  /**
   * The place a bound counts, with what it counts: an array's elements
   * (`arr.type_element_count`), an integer's bits (`.type_bit_length`) or a
   * string's characters (`.capacity`); null for any other bound
   */
  static countOf(
    bound: TExpression,
  ): { readonly place: TExpression; readonly units: boolean } | null {
    if (bound.kind !== "postfix") return null;
    const last = bound.ops.at(-1);
    if (last?.kind !== "member") return null;
    const units = COUNTS.get(last.name);
    if (units === undefined) return null;
    const place =
      bound.ops.length === 1
        ? bound.primary
        : { ...bound, ops: bound.ops.slice(0, -1) };
    return { place, units };
  }

  /** Whether `loop` steps its counter by 1: `i +<- 1` or `i <- i + 1` */
  static stepsByOne(loop: TForStatement, counter: ILoopCounter): boolean {
    const update = loop.update;
    if (update?.target.kind !== "identifier") return false;
    if (update.target.name !== counter.name) return false;
    if (update.operator === "+<-") {
      return ElementLoops.isLiteral(update.value, /^1$/);
    }
    return (
      update.operator === "<-" && ElementLoops.isIncrement(update, counter)
    );
  }

  /**
   * Each place `loop` writes every element of, through its counter's
   * subscripts and the every-element subscripts of the loops inside it
   */
  everyElementWrites(loop: TForStatement): IElementWrite<TPlace>[] {
    const counter = this.coveringCounter(loop);
    if (counter === null) return [];
    const writes = this.mustWrites(loop.body, [counter.name]) ?? [];
    return writes.flatMap((write) => this.covered(write, counter));
  }

  /** The counter of `loop` when it has the one form, or null */
  private coveringCounter(loop: TForStatement): ILoopCounter | null {
    const counter = ElementLoops.counterOf(loop);
    if (counter === null || !this.runsOnce(counter)) return null;
    if (!ElementLoops.stepsByOne(loop, counter)) return null;
    return this.host.counterWrittenIn(loop) ? null : counter;
  }

  /** `write` with its subscripts by `counter` reaching every element, when each indexes the bound */
  private covered(
    write: IElementWrite<TPlace>,
    counter: ILoopCounter,
  ): IElementWrite<TPlace>[] {
    const ops = this.host.opsOf(write.place);
    const byCounter = ops.filter((op) =>
      ElementLoops.indexesBy(op, counter.name),
    );
    // `grid[i][i]` writes the diagonal: one counter in two subscripts
    // reaches only the elements where they agree, not every pair
    if (byCounter.length !== 1) return [];
    if (!this.indexesBound(write.place, byCounter[0], counter)) return [];
    const every = new Set([...write.every, ...byCounter]);
    return [
      {
        place: write.place,
        every,
        id: this.idOf(write.place, every),
      },
    ];
  }

  /** Whether subscript `op` of `place` indexes a dimension of exactly the loop's bound */
  private indexesBound(
    place: TPlace,
    op: TPostfixOpSyntax,
    counter: ILoopCounter,
  ): boolean {
    const dimension = this.host.dimensionAt(place, op);
    const bound = counter.bound;
    const value = this.host.constantOf(bound);
    if (value !== null) return dimension === value;
    const counted = ElementLoops.countOf(bound);
    if (counted?.units !== this.host.holdsUnitsAt(place, op)) return false;
    const array = this.host.placeOf(counted.place);
    if (array === null) return false;
    const ops = this.host.opsOf(place);
    const prefix = ops.slice(0, ops.indexOf(op));
    return (
      this.host.idOf(array, this.host.opsOf(array)) ===
      this.host.idOf(place, prefix)
    );
  }

  /**
   * The writes every path through `statement` that reaches its end makes
   * through a subscript by one of `counters`; null when no path reaches its
   * end, which writes everything as far as a path past it can tell
   */
  private mustWrites(
    statement: TStatement,
    counters: readonly string[],
  ): IElementWrite<TPlace>[] | null {
    if (Termination.isTerminal(statement)) return null;
    switch (statement.kind) {
      case "assignment":
        return this.assignmentWrites(statement, counters);
      case "block":
        return this.sequenceWrites(statement.statements, counters);
      case "critical":
      case "doWhile":
        return this.sequenceWrites(statement.body.statements, counters);
      case "if":
        return statement.whenFalse === null
          ? []
          : ElementLoops.allOf([
              this.mustWrites(statement.whenTrue, counters),
              this.mustWrites(statement.whenFalse, counters),
            ]);
      case "switch":
        return this.switchWrites(statement, counters);
      case "for":
        return this.innerLoopWrites(statement, counters);
      default:
        return [];
    }
  }

  private assignmentWrites(
    assignment: IAssignmentSyntax,
    counters: readonly string[],
  ): IElementWrite<TPlace>[] {
    if (assignment.operator !== "<-") return [];
    const place = this.host.placeOf(assignment.target);
    if (place === null) return [];
    const ops = this.host.opsOf(place);
    if (
      !ops.some((op) =>
        counters.some((name) => ElementLoops.indexesBy(op, name)),
      )
    ) {
      return [];
    }
    return [{ place, every: new Set(), id: this.idOf(place, new Set()) }];
  }

  private sequenceWrites(
    statements: readonly TStatement[],
    counters: readonly string[],
  ): IElementWrite<TPlace>[] | null {
    const writes = new Map<string, IElementWrite<TPlace>>();
    for (const statement of statements) {
      const each = this.mustWrites(statement, counters);
      if (each === null) return null;
      for (const write of each) writes.set(write.id, write);
    }
    return [...writes.values()];
  }

  private switchWrites(
    statement: Extract<TStatement, { kind: "switch" }>,
    counters: readonly string[],
  ): IElementWrite<TPlace>[] | null {
    const bodies = [
      ...statement.cases.map((c) => c.body),
      ...(statement.defaultCase === null ? [] : [statement.defaultCase.body]),
    ];
    const each = bodies.map((body) =>
      this.sequenceWrites(body.statements, counters),
    );
    if (this.host.matchesNoCase(statement)) each.push([]);
    return ElementLoops.allOf(each);
  }

  /** A loop inside: the writes of its body when it certainly runs, its own counter's reaching every element */
  private innerLoopWrites(
    loop: TForStatement,
    counters: readonly string[],
  ): IElementWrite<TPlace>[] {
    const counter = ElementLoops.counterOf(loop);
    if (counter === null || !this.runsOnce(counter)) return [];
    const outer = this.mustWrites(loop.body, counters) ?? [];
    const writes = new Map(outer.map((write) => [write.id, write]));
    for (const write of this.everyElementWrites(loop)) {
      if (this.indexesAny(write, counters)) writes.set(write.id, write);
    }
    return [...writes.values()].filter((write) =>
      this.indexesAny(write, counters),
    );
  }

  /** Whether `write` has a subscript by one of `counters` not yet every-element */
  private indexesAny(
    write: IElementWrite<TPlace>,
    counters: readonly string[],
  ): boolean {
    return this.host
      .opsOf(write.place)
      .some(
        (op) =>
          !write.every.has(op) &&
          counters.some((name) => ElementLoops.indexesBy(op, name)),
      );
  }

  private idOf(place: TPlace, every: ReadonlySet<TPostfixOpSyntax>): string {
    const ops = this.host.opsOf(place);
    const marked = ops.map((op) =>
      every.has(op) && op.kind === "subscript"
        ? { ...op, start: { ...op.start, written: "*" } }
        : op,
    );
    return this.host.idOf(place, marked as readonly TPostfixOpSyntax[]);
  }

  /** The writes every one of `each` makes; null in `each` is every write */
  private static allOf<T extends { readonly id: string }>(
    each: readonly (T[] | null)[],
  ): T[] | null {
    const reached = each.filter((writes): writes is T[] => writes !== null);
    if (reached.length === 0) return null;
    return reached[0].filter((write) =>
      reached.every((writes) => writes.some((other) => other.id === write.id)),
    );
  }

  /**
   * Every struct or array initializer `loop`'s body stores, on any path,
   * that a path may end with. Each is applied after the loop's
   * every-element writes, so what one leaves out stays undefined whatever
   * order the paths write in
   */
  leftOutWrites(loop: TForStatement): ILeftOutWrite<TPlace>[] {
    const counter = ElementLoops.counterOf(loop);
    return this.leftOutIn(loop.body, counter === null ? [] : [counter.name]);
  }

  private leftOutIn(
    statement: TStatement,
    counters: readonly string[],
  ): ILeftOutWrite<TPlace>[] {
    switch (statement.kind) {
      case "assignment":
        return this.leftOutOf(statement);
      case "block":
        return this.leftOutInSequence(statement.statements, counters);
      case "critical":
      case "doWhile":
      case "forever":
        return this.leftOutInSequence(statement.body.statements, counters);
      case "while":
        return this.leftOutIn(statement.body, counters);
      case "if":
        return [
          ...this.leftOutIn(statement.whenTrue, counters),
          ...(statement.whenFalse === null
            ? []
            : this.leftOutIn(statement.whenFalse, counters)),
        ];
      case "switch":
        return [
          ...statement.cases.map((c) => c.body),
          ...(statement.defaultCase === null
            ? []
            : [statement.defaultCase.body]),
        ].flatMap((body) => this.leftOutInSequence(body.statements, counters));
      case "for":
        return this.leftOutInLoop(statement, counters);
      default:
        return [];
    }
  }

  /** An inner loop's header and body, its own counter's subscripts named by it */
  private leftOutInLoop(
    loop: TForStatement,
    counters: readonly string[],
  ): ILeftOutWrite<TPlace>[] {
    const counter = ElementLoops.counterOf(loop);
    const inner = counter === null ? counters : [...counters, counter.name];
    return [
      ...(loop.init?.kind === "assignment" ? this.leftOutOf(loop.init) : []),
      ...(loop.update === null ? [] : this.leftOutOf(loop.update)),
      ...this.leftOutIn(loop.body, inner),
    ];
  }

  /**
   * Each statement's initializers, less what the statements after it in
   * the block certainly write again; none past a statement no path leaves
   */
  private leftOutInSequence(
    statements: readonly TStatement[],
    counters: readonly string[],
  ): ILeftOutWrite<TPlace>[] {
    return statements.flatMap((statement, index) => {
      let found = this.leftOutIn(statement, counters);
      for (const later of statements.slice(index + 1)) {
        if (found.length === 0) break;
        const writes = this.mustWrites(later, counters);
        if (writes === null) return [];
        found = found.flatMap((leftOut) => this.writtenAgain(leftOut, writes));
      }
      return found;
    });
  }

  /** `leftOut`, after `writes`: gone when one writes its place whole, else less the members they write */
  private writtenAgain(
    leftOut: ILeftOutWrite<TPlace>,
    writes: readonly IElementWrite<TPlace>[],
  ): ILeftOutWrite<TPlace>[] {
    const id = this.idOf(leftOut.place, new Set());
    const redefined = [...leftOut.redefined];
    for (const write of writes) {
      if (write.id === id || id.startsWith(`${write.id}.`)) return [];
      if (id.startsWith(`${write.id}[`)) return [];
      const member = write.id.startsWith(`${id}.`)
        ? write.id.slice(id.length + 1)
        : null;
      // A member chain only: a subscript under it names one element
      if (member !== null && !member.includes("[")) redefined.push(member);
    }
    return [{ ...leftOut, redefined }];
  }

  /** An initializer `assignment` stores whole, as a left-out write */
  private leftOutOf(assignment: IAssignmentSyntax): ILeftOutWrite<TPlace>[] {
    if (assignment.operator !== "<-") return [];
    if (WrittenFields.of(assignment.value) === null) return [];
    const place = this.host.placeOf(assignment.target);
    return place === null
      ? []
      : [{ place, value: assignment.value, redefined: [] }];
  }

  /** `arr[name]`: a subscript of one element, at the counter `name` */
  private static indexesBy(
    op: TPostfixOpSyntax,
    name: string,
  ): op is TSubscript {
    return (
      op.kind === "subscript" &&
      op.start.kind === "identifier" &&
      op.start.name === name &&
      ElementLoops.isLiteral(op.length, /^1$/)
    );
  }

  private static isIncrement(
    update: IAssignmentSyntax,
    counter: ILoopCounter,
  ): boolean {
    const value = update.value;
    return (
      value.kind === "binary" &&
      value.operators.length === 1 &&
      value.operators[0] === "+" &&
      value.operands[0].kind === "identifier" &&
      value.operands[0].name === counter.name &&
      ElementLoops.isLiteral(value.operands[1], /^1$/)
    );
  }

  private static isLiteral(
    expression: TExpression | null,
    text: RegExp,
  ): boolean {
    return expression?.kind === "literal" && text.test(expression.text);
  }
}

export default ElementLoops;
