import invariant from "../../../utils/invariant";
import BindingSite from "../../../utils/BindingSite";
import CompositeType from "../../../utils/CompositeType";
import ConstantEvaluator from "../../../utils/ConstantEvaluator";
import ConstExprLowering from "../../../utils/ConstExprLowering";
import DeclarationParts from "../../../utils/DeclarationParts";
import Evaluated from "../../../utils/Evaluated";
import ExpressionNodes from "../../../utils/ExpressionNodes";
import OperandTyper from "../../../utils/OperandTyper";
import OverflowBehaviorUtils from "../../../utils/OverflowBehaviorUtils";
import ValidTypeAssignment from "../../../utils/ValidTypeAssignment";
import OverflowBounds from "../../../utils/OverflowBounds";
import OverflowOperation from "../../../utils/OverflowOperation";
import SafeDivision from "../../../utils/SafeDivision";
import StatementNodes from "../../../utils/StatementNodes";
import TypeCheckUtils from "../../../utils/TypeCheckUtils";
import ValuePositions from "./ValuePositions";
import type IEvaluation from "../../../types/IEvaluation";
import type IEvaluations from "../../../types/IEvaluations";
import type IOperandType from "../../../types/IOperandType";
import type ISourceSite from "../../../types/ISourceSite";
import type IOperationOverflow from "../../../types/IOperationOverflow";
import type TEssentialCategory from "../../../types/TEssentialCategory";
import type ITypingContext from "../../../types/ITypingContext";
import type IValuePositions from "../../../types/IValuePositions";
import type IValueSite from "../../../types/IValueSite";
import type TMacroArgumentUse from "../../../types/TMacroArgumentUse";
import type TValueSite from "../../../types/TValueSite";
import type TConstResult from "../../../types/TConstResult";
import type IBoundedStore from "../../../types/IBoundedStore";
import type TEvaluationOrigin from "../../../types/TEvaluationOrigin";
import type IConstantEnvironment from "../../../utils/types/IConstantEnvironment";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";

/**
 * The type an operation's own value is folded at. 2.1 has already rejected
 * a chain that does not fit its destination (E0910, ADR-044), so the widest
 * signed type holds one that reaches render exactly: `i64 big <- 2147483647
 * + 1` is 2147483648, which no i32 step could give (#1863 review). Stage 2
 * of #1754 folds it at the evaluation's type.
 */
const WIDEST_SIGNED = "i64";

/** ADR-044 "Integer Literals": the type of one nothing gives a type */
const DEFAULT_INTEGER = "i32";

/** What a bit range reads its value as: C masks it with an unsigned number */
const BITS_READ = "u32";

/**
 * The origin an operation the walk decides carries until the walk has placed
 * every value: `of` then gives it the origin its position gives
 */
const UNPLACED: TEvaluationOrigin = { kind: "standalone" };

/** Each operation a modifier cast encloses, with the cast (#2732) */
type TEnclosingCasts = ReadonlyMap<TExpression, TExpressionOf<"cast">>;

/**
 * The integer types a macro's value meets, nearest first; null for a type that
 * is no integer's. Empty where 2.1 knows no type, such as an index's.
 */
type TPlace = readonly (string | null)[];

/** The types beside a call, and whether a cast ends them */
interface ITypesBeside {
  readonly types: TPlace;
  readonly isCast: boolean;
}

type TArgumentSite = Extract<TValueSite, { kind: "argument" }>;

/** What the type of a macro's place is read from */
interface ISurroundings {
  readonly sites: IValuePositions["sites"];
  readonly beside: ReadonlyMap<TExpression, ITypesBeside>;
  readonly choosing: ReadonlySet<TExpression>;
}

/**
 * #1754: the one decider of the type each operation runs at (ADR-024's order
 * of operations) and of what it does on overflow (ADR-044), for every
 * operator node, compound assignment and safe division in one file. 2.1
 * decides them once -- an operation the walk that places every value reads,
 * on that read, and the rest straight after the walk -- and every later
 * reader -- 2.1's checks, 2.2's helpers, 2.3 -- reads them.
 */
class Evaluations {
  static of(
    program: IProgramSyntax,
    positions: IValuePositions,
    context: ITypingContext,
    decidedInWalk: ReadonlyMap<TExpression, IEvaluation>,
    casts: TEnclosingCasts,
    environment: IConstantEnvironment,
  ): IEvaluations {
    const of = new Map<TExpression, IEvaluation>();
    // An operation's leaves are typed with the operations already decided:
    // each node's after the nodes inside it, so reading one not yet decided
    // throws rather than deciding it a second way
    const typing: ITypingContext = {
      ...context,
      evaluations: Evaluations.storeOf(of),
    };
    const nodes = Evaluations.nodesInsideOut(program);
    for (const node of nodes) {
      if (Evaluated.isOperation(node)) {
        of.set(
          node,
          Evaluations.operationAfterWalk(
            node,
            positions,
            typing,
            environment,
            decidedInWalk,
            casts,
          ),
        );
      }
    }
    const compounds = new Map<IAssignmentSyntax, IEvaluation>();
    for (const member of program.members) {
      for (const site of StatementNodes.assignments(member.declaration)) {
        if (site.compound === null) continue;
        // ADR-024: `y op<- b` is the operation `y op b`, which 1.2 made its
        // value, so the compound is that operation's one evaluation
        const evaluation = of.get(site.value);
        invariant(
          evaluation !== undefined,
          "a compound's value is the operation it applies",
        );
        compounds.set(site, evaluation);
      }
    }
    const divisions = new Map<TExpression, IEvaluation>();
    for (const node of nodes) {
      const call = SafeDivision.callOf(node);
      if (call !== null) {
        divisions.set(
          node,
          Evaluations.division(
            call.args,
            SafeDivision.operatorOf(call.name),
            positions,
            typing,
            environment,
          ),
        );
      }
    }
    return {
      of,
      compounds,
      divisions,
      operands: Evaluations.operandsOf(nodes, environment),
      stores: Evaluations.boundedStoresOf(nodes, positions, typing),
      arguments: Evaluations.boundedArgumentsOf(positions, typing),
      quotients: Evaluations.storedQuotientsOf(divisions, typing),
      ...Evaluations.untypedArgumentsOf(nodes, positions, typing),
    };
  }

  /**
   * ADR-024 "Positions without a destination": the type each argument no
   * parameter types is evaluated at (`IEvaluations.untypedArguments`), and
   * the type C or C++ is handed it at (`IEvaluations.passedTypes`)
   */
  private static untypedArgumentsOf(
    nodes: readonly TExpression[],
    positions: IValuePositions,
    typing: ITypingContext,
  ): Pick<IEvaluations, "untypedArguments" | "passedTypes"> {
    const surroundings = {
      sites: positions.sites,
      beside: Evaluations.typesBesideCalls(nodes, typing),
      choosing: Evaluations.choosing(nodes, positions.sites),
    };
    const untypedArguments = new Map<TExpression, string | null>();
    const passedTypes = new Map<TExpression, string>();
    for (const [value, at] of positions.sites) {
      if (value !== Evaluations.argumentAt(at)) continue;
      const passed = Evaluations.passedTypeAt(at, typing);
      if (passed !== null) passedTypes.set(value, passed);
      const type = Evaluations.untypedArgumentAt(
        at,
        passed,
        surroundings,
        typing,
      );
      if (type !== undefined) untypedArguments.set(value, type);
    }
    return { untypedArguments, passedTypes };
  }

  /**
   * What `IEvaluations.passedTypes` holds for `at`'s argument: the widest
   * integer type its operands name, where C or C++ takes the parameter's type
   * from the argument. Null for any other argument, and for one whose
   * operands name no integer type.
   */
  private static passedTypeAt(
    at: IValueSite,
    typing: ITypingContext,
  ): string | null {
    const value = Evaluations.argumentAt(at);
    if (value === null || at.site.kind !== "argument") return null;
    if (!at.site.hasNoParameter && !at.site.reachesOverloadSet) return null;
    // A whole array is passed as C passes it, a pointer to its first element
    const isWholeArray = OperandTyper.valueLeaves(value, typing).some(
      (leaf) => leaf !== null && leaf.dimensions.length > 0,
    );
    return isWholeArray ? null : Evaluations.widestOf(value, typing);
  }

  /**
   * What `IEvaluations.untypedArguments` holds for `at`'s argument, if it
   * does; `passed` is the type it is passed at (`passedTypeAt`)
   */
  private static untypedArgumentAt(
    at: IValueSite,
    passed: string | null,
    surroundings: ISurroundings,
    typing: ITypingContext,
  ): string | null | undefined {
    const value = Evaluations.argumentAt(at);
    if (value === null || at.site.kind !== "argument") return undefined;
    const onItsOwn = Evaluations.typeOnItsOwn(value, typing) ?? undefined;
    if (at.site.hasNoParameter) return onItsOwn;
    // An overload set's is evaluated on its own where its operands name a
    // type; a number that names none is written for the overload that takes
    // it (#1609)
    if (at.site.reachesOverloadSet) return passed ?? undefined;
    const use = Evaluations.macroUseOf(at.site, typing);
    if (use === "text") return null;
    if (use === null || onItsOwn === undefined) return undefined;
    return (
      Evaluations.widestOf(value, typing) ??
      Evaluations.plainNumberAt(
        Evaluations.placeOf(at.site, surroundings, typing),
      )
    );
  }

  /**
   * The type a plain number has in a macro that stands where `place`'s types
   * are: their sign, since C puts the number there (MISRA C:2012 Rule 10.4),
   * and at least `i32`'s width, since the macro may narrow what it is passed.
   * Null where the nearest type is no integer's
   */
  private static plainNumberAt(place: TPlace): string | null | undefined {
    const [nearest] = place;
    if (nearest == null) return nearest;
    const widths = [DEFAULT_INTEGER, ...place].map(
      (type) => OperandTyper.widthOf(type) ?? 0,
    );
    const sign = TypeCheckUtils.isSigned(nearest) ? "i" : "u";
    return `${sign}${Math.max(...widths)}`;
  }

  /**
   * The types the value of a macro's call meets: that of the operands beside
   * it, a cast's around it, and that of the place it lands in. One
   * that is read further lands nowhere: a bit range, `STATUS(3)[0, 8]`, takes
   * an unsigned value, and a member or an element is of no integer.
   */
  private static placeOf(
    site: TArgumentSite,
    surroundings: ISurroundings,
    typing: ITypingContext,
  ): TPlace {
    if (site.op !== site.call.ops.length - 1) {
      const { steps } = OperandTyper.chainOf(site.call, typing);
      const { subscript } = steps[site.op + 1];
      // As a value, a subscript that is no element's reads bits
      const isWhole = subscript === null || subscript === "array_element";
      return [isWhole ? null : BITS_READ];
    }
    const beside = surroundings.beside.get(site.call);
    const types = beside?.types ?? [];
    const at = surroundings.sites.get(site.call);
    const landsNowhere =
      beside?.isCast === true || surroundings.choosing.has(site.call);
    return landsNowhere || at === undefined
      ? types
      : [...types, ...Evaluations.landingOf(at, surroundings, typing)];
  }

  /**
   * Each value of a ternary's condition that the walk gives the ternary's own
   * site: it chooses the value that lands there, and does not land itself
   */
  private static choosing(
    nodes: readonly TExpression[],
    sites: IValuePositions["sites"],
  ): ReadonlySet<TExpression> {
    return new Set(
      nodes.flatMap((node) =>
        node.kind === "ternary"
          ? ExpressionNodes.direct(node.condition).filter(
              (inner) => sites.get(inner) === sites.get(node),
            )
          : [],
      ),
    );
  }

  /**
   * The integer types of the place `at` lands a value in: its own, `i32` for
   * an argument no parameter types, or for a macro's, the macro's own place
   */
  private static landingOf(
    at: IValueSite,
    surroundings: ISurroundings,
    typing: ITypingContext,
  ): TPlace {
    const own = CompositeType.integerNameOf(at.destination);
    if (own !== null) return [own];
    if (at.site.kind !== "argument") return [];
    if (at.site.hasNoParameter) return [DEFAULT_INTEGER];
    return Evaluations.macroUseOf(at.site, typing) === "value"
      ? Evaluations.placeOf(at.site, surroundings, typing)
      : [];
  }

  /**
   * By each call that is an operand: the integer type of the operands it is
   * combined with, and the type of a cast around them, which is where their
   * value lands; null for a type that is no integer's. `nodes` stand inside
   * out, so the outermost comes last.
   */
  private static typesBesideCalls(
    nodes: readonly TExpression[],
    typing: ITypingContext,
  ): ISurroundings["beside"] {
    const beside = new Map<TExpression, ITypesBeside>();
    for (const node of nodes) {
      const type = Evaluations.typeGivenBy(node, typing);
      if (type === undefined) continue;
      const isCast = node.kind === "cast";
      const value = isCast ? node.operand : node;
      for (const leaf of OperandTyper.valueLeafExpressions(value)) {
        if (leaf === node || leaf.kind !== "postfix") continue;
        const types = [...(beside.get(leaf)?.types ?? []), type];
        beside.set(leaf, { types, isCast });
      }
    }
    return beside;
  }

  /**
   * The type a cast or an operation gives the plain numbers in it, null for one
   * that is no integer's; undefined for a node that gives none
   */
  private static typeGivenBy(
    node: TExpression,
    typing: ITypingContext,
  ): string | null | undefined {
    if (node.kind === "cast") {
      return CompositeType.integerNameOf(OperandTyper.typeOf(node, typing));
    }
    return Evaluated.isOperation(node) && Evaluations.isTyped(node, typing)
      ? Evaluations.widestOf(node, typing)
      : undefined;
  }

  /** The argument a site places, or null for a site of another kind */
  private static argumentAt(at: IValueSite): TExpression | null {
    if (at.site.kind !== "argument") return null;
    const call = at.site.call.ops[at.site.op];
    invariant(call.kind === "call", "an argument's site names its call");
    return call.arguments[at.site.argument];
  }

  /** What the header macro an argument is passed to makes of it; null for none */
  private static macroUseOf(
    site: TArgumentSite,
    typing: ITypingContext,
  ): TMacroArgumentUse | null {
    const { primary } = site.call;
    return site.op === 0 &&
      site.callee === null &&
      primary.kind === "identifier"
      ? typing.program.macroArgumentUse(
          typing.sourceFile,
          primary.name,
          site.argument,
        )
      : null;
  }

  /** The widest integer type of the value's typed operands */
  private static widestOf(
    value: TExpression,
    typing: ITypingContext,
  ): string | null {
    return CompositeType.integerOf(OperandTyper.valueLeaves(value, typing));
  }

  /**
   * The integer type of a value nothing else types: the widest of its typed
   * operands, or `i32` for a number beside none (ADR-044 "Integer Literals").
   * An operand cnx cannot type, such as a function-like macro's result, is
   * none. Null for a value that is no integer.
   */
  private static typeOnItsOwn(
    value: TExpression,
    typing: ITypingContext,
  ): string | null {
    const widest = Evaluations.widestOf(value, typing);
    if (widest !== null) return widest;
    return !Evaluations.isTyped(value, typing) &&
      OperandTyper.valueLeafExpressions(value).some((leaf) =>
        Evaluations.isUntypedInteger(leaf, typing),
      )
      ? DEFAULT_INTEGER
      : null;
  }

  /** Whether an operand of the value has a type cnx knows, an integer or not */
  private static isTyped(value: TExpression, typing: ITypingContext): boolean {
    return OperandTyper.valueLeaves(value, typing).some(
      (type) => (type?.category ?? "none") !== "none",
    );
  }

  /** An unsuffixed integer literal, or a header's integer macro */
  private static isUntypedInteger(
    leaf: TExpression,
    typing: ITypingContext,
  ): boolean {
    if (OperandTyper.isIntegerMacro(leaf, typing)) return true;
    const type = OperandTyper.typeOf(leaf, typing);
    return type !== null && ValidTypeAssignment.isIntegerLiteral(type);
  }

  /**
   * ADR-044 (#2602): each value stored into a bounded place, folded at the
   * place's type, as a literal written there is typed. A cast that names
   * bounds is such a place: its operand is stored into them, "the cast
   * itself" among ADR-044's stores.
   */
  private static boundedStoresOf(
    nodes: readonly TExpression[],
    positions: IValuePositions,
    typing: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    const stores = new Map<TExpression, IBoundedStore>();
    const store = (value: TExpression, destination: IOperandType): void => {
      stores.set(
        value,
        Evaluations.boundedStore(
          value,
          destination,
          BindingSite.of(destination.binding, typing),
          typing,
        ),
      );
    };
    for (const value of positions.stores) {
      const destination = ValuePositions.destinationOf(positions.sites, value);
      if (destination?.overflowBounds == null) continue;
      store(value, destination);
    }
    for (const node of nodes) {
      if (node.kind !== "cast" || node.overflowBounds === null) continue;
      const destination = OperandTyper.typeOf(node, typing);
      invariant(
        destination?.overflowBounds != null,
        "1.4 settled every bound a cast names",
      );
      store(node.operand, destination);
    }
    return stores;
  }

  /**
   * ADR-044 (#2602): each argument a call passes to a bounded parameter of a
   * cnx function, folded at the parameter's type. A `safe_div` output is a
   * place the call writes, not a value it passes, so it is not one.
   */
  private static boundedArgumentsOf(
    positions: IValuePositions,
    typing: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    const found = new Map<TExpression, IBoundedStore>();
    for (const [value, at] of positions.sites) {
      if (at.site.kind !== "argument" || at.site.callee === null) continue;
      // The walk gives what an argument passes through, a cast's operand or
      // a parenthesized value, the argument's site too
      const call = at.site.call.ops[at.site.op];
      invariant(call.kind === "call", "an argument's site names its call");
      if (call.arguments[at.site.argument] !== value) continue;
      const destination = at.destination;
      if (destination?.overflowBounds == null) continue;
      found.set(
        value,
        Evaluations.boundedStore(
          value,
          destination,
          BindingSite.ofSymbol(at.site.callee),
          typing,
        ),
      );
    }
    return found;
  }

  /**
   * ADR-044 (#2602): each safe division into a bounded output whose exact
   * quotient is known, the value the call stores (`IEvaluations.quotients`).
   * The operands' shared bounds reduce it first, so one they hold is stored
   * as it is, and one they do not is E0910's.
   */
  private static storedQuotientsOf(
    divisions: ReadonlyMap<TExpression, IEvaluation>,
    typing: ITypingContext,
  ): ReadonlyMap<TExpression, IBoundedStore> {
    const found = new Map<TExpression, IBoundedStore>();
    for (const [call, division] of divisions) {
      const output = division.type;
      const quotient = division.constant;
      if (output?.overflowBounds == null || quotient?.kind !== "value") {
        continue;
      }
      const shared = division.overflowBounds;
      if (shared !== null && !OverflowBounds.holds(shared, quotient.value)) {
        continue;
      }
      found.set(call, {
        destination: output,
        folded: quotient,
        declaredAt: BindingSite.of(output.binding, typing),
      });
    }
    return found;
  }

  /** `value` stored into `destination`, folded at the place's type */
  private static boundedStore(
    value: TExpression,
    destination: IOperandType,
    declaredAt: ISourceSite | undefined,
    typing: ITypingContext,
  ): IBoundedStore {
    return {
      destination,
      folded: OperandTyper.constantResultOf(
        value,
        typing,
        destination.typeName,
      ),
      declaredAt,
    };
  }

  /**
   * The value of each operand an operation checks for a known value, folded
   * with no context, where ADR-044 takes an untyped literal at `i32`: a
   * binary's operands after its first, which the divisor rule reads (ADR-051,
   * ADR-044); a unary's operand, which the negation rule reads; a compound
   * assignment's value. Stage 2 of #1754 folds them at the evaluation's type,
   * and with them the divisor `65536 * 65536` an `i64` divides by, which
   * render already writes as 4294967296.
   */
  private static operandsOf(
    nodes: readonly TExpression[],
    environment: IConstantEnvironment,
  ): ReadonlyMap<TExpression, TConstResult> {
    // A compound's `e` is its operation's right operand (ADR-024)
    const operands = nodes.flatMap(Evaluations.checkedOperandsOf);
    return new Map(
      operands.map((operand) => [
        operand,
        Evaluations.fold(operand, environment, null),
      ]),
    );
  }

  private static checkedOperandsOf(node: TExpression): readonly TExpression[] {
    if (node.kind === "binary") return node.operands.slice(1);
    return node.kind === "unary" ? [node.operand] : [];
  }

  private static fold(
    expr: TExpression,
    environment: IConstantEnvironment,
    context: string | null,
  ): TConstResult {
    return ConstantEvaluator.fold(
      ConstExprLowering.lower(expr),
      environment,
      context,
    );
  }

  /**
   * Every expression node of the program, its declarations in source order
   * and each outermost expression's nodes inside out: a node after every
   * node inside it
   */
  private static nodesInsideOut(program: IProgramSyntax): TExpression[] {
    return program.members.flatMap((member) =>
      DeclarationParts.of(member.declaration).flatMap((part) =>
        [...ExpressionNodes.of(part)].reverse(),
      ),
    );
  }

  /**
   * The evaluations the walk that places every value types with (#1754
   * review). The walk types an operation only where a postfix chain starts
   * with one: `(head + 1)[0, 4]` in a target's index, or
   * `(c ? a : b).f(...)` as a callee, whose type finds the function and so
   * its arguments' parameters. What an operation runs at does not wait on
   * where the walk places it, so it is decided on that first read, by the
   * rule every operation is decided by, into `decided`; `of` keeps it and
   * gives it its origin once the walk has placed every value.
   */
  static whileWalking(
    context: ITypingContext,
    decided: Map<TExpression, IEvaluation>,
    casts: TEnclosingCasts,
    environment: IConstantEnvironment,
  ): IEvaluations {
    const store = Evaluations.storeOf({
      get: (node: TExpression): IEvaluation | undefined => {
        const known = decided.get(node);
        if (known !== undefined || !Evaluated.isOperation(node)) return known;
        const evaluation = Evaluations.operation(
          node,
          UNPLACED,
          { ...context, evaluations: store },
          environment,
          casts,
        );
        decided.set(node, evaluation);
        return evaluation;
      },
    });
    return store;
  }

  /**
   * ADR-024 "Overflow", ADR-044 (#2732): each operation a cast that names a
   * modifier encloses, with that cast -- the nearest, since a cast is a leaf
   * of the value it is part of. What lands in a call or a subscript inside
   * it is that call's or subscript's, not the cast's. Read from the syntax
   * once per file, before any operation is decided.
   */
  static enclosingCasts(program: IProgramSyntax): TEnclosingCasts {
    const found = new Map<TExpression, TExpressionOf<"cast">>();
    for (const node of ExpressionNodes.ofProgram(program)) {
      if (node.kind !== "cast" || node.overflow === null) continue;
      for (const enclosed of OperandTyper.valueNodes(node.operand)) {
        if (Evaluated.isOperation(enclosed)) found.set(enclosed, node);
      }
    }
    return found;
  }

  /** A store whose operations are `of` and which holds nothing else yet */
  private static storeOf(of: IEvaluations["of"]): IEvaluations {
    return {
      of,
      compounds: new Map(),
      divisions: new Map(),
      operands: new Map(),
      stores: new Map(),
      arguments: new Map(),
      quotients: new Map(),
      untypedArguments: new Map(),
      passedTypes: new Map(),
    };
  }

  /**
   * An operation's evaluation once the walk has placed every value: the one
   * the walk decided when it read the operation, or decided now, each with
   * the origin its position gives
   */
  private static operationAfterWalk(
    node: TExpressionOf<"unary" | "ternary" | "binary">,
    positions: IValuePositions,
    typing: ITypingContext,
    environment: IConstantEnvironment,
    decidedInWalk: ReadonlyMap<TExpression, IEvaluation>,
    casts: TEnclosingCasts,
  ): IEvaluation {
    const origin = Evaluations.originOf(positions.sites.get(node));
    const walked = decidedInWalk.get(node);
    return walked === undefined
      ? Evaluations.operation(node, origin, typing, environment, casts)
      : { ...walked, origin };
  }

  private static operation(
    node: TExpressionOf<"unary" | "ternary" | "binary">,
    origin: TEvaluationOrigin,
    typing: ITypingContext,
    environment: IConstantEnvironment,
    casts: TEnclosingCasts,
  ): IEvaluation {
    const type = Evaluations.typeOf(node, typing);
    // A Boolean operation, `!` and a negated literal are their own one leaf
    const leaves = OperandTyper.valueLeafExpressions(node).map((leaf) =>
      leaf === node ? type : OperandTyper.typeOf(leaf, typing),
    );
    return {
      type,
      constant: Evaluations.fold(node, environment, WIDEST_SIGNED),
      origin,
      ...Evaluations.overflowOf(
        Evaluations.operatorsOf(node, type),
        leaves,
        casts.get(node),
        typing,
      ),
    };
  }

  /**
   * The operators an operation applies: a chain's, and a unary `-` of a
   * signed integer, which ADR-044 makes an operator of its own (#2418). A
   * unary `-` of an unsigned one is #2652's error, and `!` and `~` compute
   * no value past their operand's.
   */
  private static operatorsOf(
    node: TExpressionOf<"unary" | "ternary" | "binary">,
    type: IOperandType | null,
  ): readonly string[] {
    if (node.kind === "binary") return node.operators;
    if (node.kind !== "unary" || node.operator !== "-") return [];
    const typeName = type?.typeName ?? null;
    return typeName !== null && TypeCheckUtils.isSigned(typeName) ? ["-"] : [];
  }

  /**
   * ADR-044: an operation's behavior, by its operands' modifiers, and the
   * bounds its exact value is reduced into -- only for arithmetic, the
   * operators that compute a value past the operands' own (#2602)
   */
  private static overflowOf(
    operators: readonly string[],
    leaves: ReadonlyArray<IOperandType | null>,
    enclosing: TExpressionOf<"cast"> | undefined,
    typing: ITypingContext,
  ): IOperationOverflow {
    // ADR-024 "Overflow", ADR-044 (#2732): a cast that names a modifier
    // gives it to every operand it encloses, in place of their own
    const written =
      enclosing === undefined
        ? null
        : OperandTyper.writtenOverflowOf(enclosing, typing);
    return written === null
      ? Evaluations.operationOverflowOf(operators, leaves)
      : Evaluations.reducedOverflow(operators, written);
  }

  /**
   * ADR-044: the behavior and bounds of an operation no cast encloses, by
   * its operands' modifiers. A compound's operation is one (ADR-024), so a
   * test standing in for 2.1's walk asks this rule too
   */
  static operationOverflowOf(
    operators: readonly string[],
    leaves: ReadonlyArray<IOperandType | null>,
  ): IOperationOverflow {
    return Evaluations.reducedOverflow(
      operators,
      OverflowBehaviorUtils.operationOf(leaves),
    );
  }

  /**
   * ADR-044: an operation keeps the bounds its behavior was decided with only
   * when every operator in it is arithmetic; a shift, a bitwise operator and
   * a comparison reduce into none, and the store narrows what they produce
   */
  private static reducedOverflow(
    operators: readonly string[],
    decided: IOperationOverflow,
  ): IOperationOverflow {
    const reduces =
      operators.length > 0 && operators.every(OverflowOperation.isArithmetic);
    return reduces ? decided : { ...decided, overflowBounds: null };
  }

  /**
   * The type an operation runs at (ADR-024): a Boolean level is `bool`, a
   * shift its shifted value's type -- the count is never an operand (C01) --
   * a ternary its value arms', a unary its operand's, and any other level the
   * composite of its value leaves. Its side effect is every evaluated
   * child's, `OperandTyper.hasSideEffect`: a Boolean operation's operands, a
   * ternary's condition and a shift's count are evaluated too (#2724).
   */
  private static typeOf(
    node: TExpressionOf<"unary" | "ternary" | "binary">,
    typing: ITypingContext,
  ): IOperandType | null {
    const sideEffect = OperandTyper.hasSideEffect(node, typing);
    switch (node.kind) {
      case "unary":
        return Evaluations.unaryType(node, sideEffect, typing);
      case "ternary":
        return Evaluations.ternaryType(node, sideEffect, typing);
      case "binary": {
        if (OperandTyper.isBooleanLevel(node)) {
          return OperandTyper.booleanValue(sideEffect);
        }
        if (node.level === "shift") {
          const shifted = OperandTyper.typeOf(node.operands[0], typing);
          return shifted === null
            ? null
            : { ...shifted, hasSideEffect: sideEffect };
        }
        return Evaluations.compositeOf(
          OperandTyper.valueLeaves(node, typing),
          sideEffect,
        );
      }
    }
  }

  /**
   * The composite of these value leaves (#1668), an arithmetic level's type:
   * their one category and name
   * if they share them, and the integer type `CompositeType` computes them
   * in, with its width
   */
  static compositeOf(
    leaves: ReadonlyArray<IOperandType | null>,
    hasSideEffect: boolean,
  ): IOperandType {
    const typed = leaves.filter((leaf): leaf is IOperandType => leaf !== null);
    const categories = new Set(
      typed.map((leaf) => leaf.category).filter((c) => c !== "none"),
    );
    const names = new Set(typed.map((leaf) => leaf.typeName));
    const category =
      categories.size === 1 ? ([...categories][0] ?? "none") : "none";
    // The integer type the composite computes in, settled here once (#1760
    // second review): four consumers each re-derived it from the leaves
    const integer = CompositeType.integerOf(leaves);
    return {
      ...OperandTyper.plain(
        integer ?? Evaluations.compositeName(names, category, leaves),
      ),
      category,
      bitWidth: integer === null ? null : OperandTyper.widthOf(integer),
      hasSideEffect,
      form: { kind: "composite", leaves },
    };
  }

  /**
   * A non-integer composite's type name: its leaves' one name, or for
   * floating leaves of different names C's usual arithmetic conversion
   * (`CompositeType`). An integer composite is typed by `CompositeType.
   * integerOf`, with its width, and its `bitWidth` says it is one.
   */
  private static compositeName(
    names: ReadonlySet<string | null>,
    category: TEssentialCategory,
    leaves: ReadonlyArray<IOperandType | null>,
  ): string | null {
    if (names.size === 1) return [...names][0] ?? null;
    return category === "floating" ? CompositeType.floatingOf(leaves) : null;
  }

  private static ternaryType(
    node: TExpressionOf<"ternary">,
    hasSideEffect: boolean,
    typing: ITypingContext,
  ): IOperandType {
    const whenTrue = OperandTyper.typeOf(node.whenTrue, typing);
    const whenFalse = OperandTyper.typeOf(node.whenFalse, typing);
    const same =
      whenTrue !== null &&
      whenFalse !== null &&
      whenTrue.typeName === whenFalse.typeName &&
      whenTrue.category === whenFalse.category;
    return {
      ...(same ? whenTrue : Evaluations.floatingArms(whenTrue, whenFalse)),
      overflow: null,
      overflowBounds: null,
      binding: null,
      hasSideEffect,
      volatileAccess: false,
      form: { kind: "ternary", arms: [whenTrue, whenFalse] },
    };
  }

  /**
   * Two arms of different types: C's usual arithmetic conversion when every
   * arm with an essential category is floating (`c ? k : 2.0` is f64), and
   * untyped otherwise -- E0810 rejects the mixes in 2.1.
   */
  private static floatingArms(
    whenTrue: IOperandType | null,
    whenFalse: IOperandType | null,
  ): IOperandType {
    const arms = [whenTrue, whenFalse];
    const categorized = arms.filter(
      (arm): arm is IOperandType => arm !== null && arm.category !== "none",
    );
    const allFloating =
      categorized.length > 0 &&
      categorized.every((arm) => arm.category === "floating");
    if (!allFloating) return OperandTyper.plain(null);
    return {
      ...OperandTyper.plain(CompositeType.floatingOf(arms)),
      category: "floating",
    };
  }

  private static unaryType(
    node: TExpressionOf<"unary">,
    hasSideEffect: boolean,
    typing: ITypingContext,
  ): IOperandType | null {
    if (node.operator === "!") return OperandTyper.booleanValue(hasSideEffect);
    const t = OperandTyper.typeOf(node.operand, typing);
    if (t === null) return null;
    const form =
      node.operator === "-" && t.form.kind === "literal"
        ? { ...t.form, negated: !t.form.negated }
        : t.form;
    return {
      ...t,
      form,
      overflow: null,
      overflowBounds: null,
      binding: null,
      hasSideEffect,
    };
  }

  /**
   * ADR-051: a safe division divides at its output's type, where its
   * numerator lands -- none when the output is no variable, which E0885
   * reports -- and saturates or wraps as `/` would over its numerator and
   * divisor, ADR-044's default when only literals are there (#2409)
   */
  private static division(
    args: readonly TExpression[],
    operator: "/" | "%",
    positions: IValuePositions,
    typing: ITypingContext,
    environment: IConstantEnvironment,
  ): IEvaluation {
    const numerator = SafeDivision.numeratorOf(args);
    const divisor = SafeDivision.divisorOf(args);
    const at =
      numerator === undefined ? undefined : positions.sites.get(numerator);
    const operation = OverflowBehaviorUtils.operationOf(
      SafeDivision.operandsOf(args).flatMap((arg) =>
        OperandTyper.valueLeaves(arg, typing),
      ),
    );
    return {
      type: at?.destination ?? null,
      // The exact `n / d` the call stores when `d` is not zero, folded as an
      // operation is; a zero divisor stores the default, which is a store of
      // its own (IValuePositions.stores)
      constant:
        numerator === undefined || divisor === undefined
          ? null
          : ConstantEvaluator.fold(
              {
                kind: "binary",
                op: operator,
                left: ConstExprLowering.lower(numerator),
                right: ConstExprLowering.lower(divisor),
              },
              environment,
              WIDEST_SIGNED,
            ),
      origin: Evaluations.originOf(at),
      overflow: OverflowBehaviorUtils.fromModifier(operation.overflow),
      overflowBounds: operation.overflowBounds,
    };
  }

  /**
   * Where an evaluation's type comes from, by the site the walk placed it at:
   * a comparison's sides meet; an index, or a value the walk placed nowhere,
   * stands alone; any other site is the destination it lands in
   */
  private static originOf(at: IValueSite | undefined): TEvaluationOrigin {
    if (at === undefined) return { kind: "standalone" };
    switch (at.site.kind) {
      case "comparison":
        return { kind: "meeting" };
      case "index":
        return { kind: "standalone" };
      default:
        return { kind: "destination", site: at.site };
    }
  }
}

export default Evaluations;
