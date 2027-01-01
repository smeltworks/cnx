/**
 * #1498: the one type-assignment step. Every value assigned to a place -- an
 * initializer, an assignment's value (a compound's is its operation,
 * ADR-024), a return value, a struct field's, a list element, an argument --
 * is asked `ValidTypeAssignment.judge` once, whatever scope it is written
 * in, and every cast's operand `ValidTypeCast.judge`, first. Ternary arms and
 * parentheses land where the value they make up lands.
 *
 * It reports E0978, the pairs between which no conversion exists. The pairs
 * other rules still decide are theirs until they move into
 * `ValidTypeAssignment` (the #1498 plan's Step 3).
 *
 * ADR-029: a function compared with a place that holds one (`=`, `!=`) is
 * judged and written as it is into that place. A place given `millis` holds
 * the function cnx wrote to call it where C spells a number of theirs two
 * ways, so `place = millis` compares it with that function, not with
 * `millis`, which is of another C type and another address. One of another
 * function type is E0879: C would compare two pointer types, which C++
 * rejects and C only warns of.
 */

import CallbackConversion from "./helpers/CallbackConversion";
import CompoundValue from "./helpers/CompoundValue";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import BindingSite from "../../utils/BindingSite";
import invariant from "../../utils/invariant";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ValidTypeAssignment from "../../utils/ValidTypeAssignment";
import ValidTypeCast from "../../utils/ValidTypeCast";
import FunctionTypeFacts from "./helpers/FunctionTypeFacts";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import TypeAssignmentErrors from "./helpers/TypeAssignmentErrors";
import TypeAssignmentInputs from "./helpers/TypeAssignmentInputs";
import StructConversion from "./helpers/StructConversion";
import ValuePositions from "./helpers/ValuePositions";
import type IFunctionForwarding from "../../types/IFunctionForwarding";
import type IOperandType from "../../types/IOperandType";
import type ITypeAssignmentPair from "../../types/ITypeAssignmentPair";
import type IValuePosition from "../../types/IValuePosition";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IFunctionTypeFacts from "../../types/IFunctionTypeFacts";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ITypeAssignmentError from "./types/ITypeAssignmentError";
import type TArrayPlace from "../../types/TArrayPlace";
import type TTypeAssignmentVerb from "./types/TTypeAssignmentVerb";
import type ITypeAssignmentReport from "./types/ITypeAssignmentReport";

/** A cast, `(T)e` */
type TCast = Extract<TExpression, { kind: "cast" }>;

/**
 * ADR-029: the matrix of the rule that a function whose C type spells a
 * number another way than its place's is called through one cnx writes
 */
const FORWARDED_FUNCTION = "forwarded-function";

/**
 * ADR-029: the matrix of the rule that a function is compared only with a
 * function or a value of its own function type
 */
const COMPARED_FUNCTION = "compared-function";

class TypeAssignmentAnalyzer {
  private readonly found: ITypeAssignmentError[] = [];
  /**
   * E0866's verdicts, a whole array of another shape or element type. They
   * are reported in the whole-array step with ADR-035's other rules for an
   * array's value, so no one array error hides another (`wholeArrayErrors`)
   */
  private readonly arrayErrors: ITypeAssignmentError[] = [];
  private readonly untyped: TExpression[] = [];
  /** Each leaf judged of its place's own type, which 2.2 reads (#2622) */
  private readonly sameType = new Set<TExpression>();
  /** Each function called through one cnx writes (ADR-029), which 2.2 reads */
  private readonly forwarded = new Map<TExpression, IFunctionForwarding>();
  /** Where 2.1 placed each value, read only to word a compound as written */
  private sites: ReadonlyMap<TExpression, IValueSite> = new Map();

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): ITypeAssignmentError[] {
    this.sites = positions.sites;
    // A cast is decided first, as its own operation (ADR-024 Nesting). One
    // that converts no operand makes no value for the place it lands in to
    // judge: its error is the one mistake
    const rejectedCasts = new Set<TExpression>();
    for (const node of ExpressionNodes.ofProgram(program)) {
      if (node.kind === "cast" && this.checkCastOperand(node)) {
        rejectedCasts.add(node);
      }
      if (node.kind === "binary" && node.level === "equality") {
        // Past its first pair a level compares a bool (ADR-001)
        const [left, right] = node.operands;
        this.checkComparedPair(left, right);
      }
    }
    for (const [value, at] of positions.sites) {
      this.checkValueLandingInPlace(value, at, positions, rejectedCasts);
    }
    return this.found;
  }

  /** Each leaf of a value a site lands, against the place it lands in */
  private checkValueLandingInPlace(
    value: TExpression,
    at: IValueSite,
    positions: IValuePositions,
    rejectedCasts: ReadonlySet<TExpression>,
  ): void {
    if (!TypeAssignmentAnalyzer.lands(value, at, positions)) return;
    if (at.destination === null) return;
    const position = ValuePositions.at(positions.positions, value);
    const place = ValuePositions.landingOf(at.destination, position);
    if (place === null) return;
    const placeText = TypeAssignmentAnalyzer.placeText(place, position);
    const placeFacts = TypeAssignmentInputs.placeFacts(
      place,
      {
        wholeString: this.writesWholeString(at, position),
        writesPartOfTarget:
          at.site.kind === "assignment" && at.site.window !== null,
        arrayPlace: TypeAssignmentAnalyzer.arrayPlaceAt(at, position),
      },
      this.context,
    );
    const verb = TypeAssignmentAnalyzer.verbAt(at);
    for (const leaf of NumberPointerConversion.landing(value)) {
      if (rejectedCasts.has(leaf)) continue;
      const inputs = TypeAssignmentInputs.of(leaf, placeFacts, this.context);
      const conversion = ValidTypeAssignment.judge(
        inputs.value,
        place,
        inputs.facts,
      );
      if (conversion.kind === "same") this.sameType.add(leaf);
      this.reportConversion(leaf, inputs, conversion, place, {
        placeText,
        verb,
        site: at.site,
      });
    }
  }

  /**
   * A cast's operand, each leaf of it against the type it casts to
   * (`ValidTypeCast`); whether the cast converts none of them. A cast to a
   * struct is one error, whatever it casts
   */
  private checkCastOperand(node: TCast): boolean {
    const place = OperandTyper.typeOf(node, this.context);
    if (place === null) return false;
    const placeFacts = TypeAssignmentInputs.placeFacts(
      place,
      { wholeString: true, writesPartOfTarget: false, arrayPlace: null },
      this.context,
    );
    let rejected = false;
    for (const leaf of NumberPointerConversion.landing(node.operand)) {
      const inputs = TypeAssignmentInputs.of(leaf, placeFacts, this.context);
      const conversion = ValidTypeCast.judge(inputs.value, place, inputs.facts);
      if (TypeAssignmentAnalyzer.isCastToStruct(conversion)) {
        this.found.push(
          StructConversion.castToStruct(
            node,
            TypeAssignmentAnalyzer.required(placeFacts.struct),
            this.context,
          ),
        );
        return true;
      }
      rejected =
        this.reportConversion(leaf, inputs, conversion, place, {
          placeText: node.type.text,
          verb: "cast",
          site: null,
        }) || rejected;
    }
    return rejected;
  }

  /**
   * ADR-029: one operand of a comparison is compared as a value of the
   * other's type. It is the one that names a function, and of two names or
   * two values the right one: written so both, each would be of the other's
   * type.
   */
  private checkComparedPair(left: TExpression, right: TExpression): void {
    if (this.namesFunction(left) && !this.namesFunction(right)) {
      this.checkCompared(right, left);
    } else {
      this.checkCompared(left, right);
    }
  }

  /** Whether a value is a function's name, or has one in an arm */
  private namesFunction(value: TExpression): boolean {
    return NumberPointerConversion.landing(value).some((leaf) =>
      FunctionTypeFacts.namesFunction(leaf, this.context),
    );
  }

  /**
   * ADR-029: `compared`, beside a value of one function type, as it is
   * judged and written into a place of that type: E0879 where its type is
   * not that function type, and the function cnx writes where only C tells
   * the two apart. A name C++ overloads share is of no one type, and neither
   * is a ternary of two functions
   */
  private checkCompared(holder: TExpression, compared: TExpression): void {
    const [held, ...others] = NumberPointerConversion.landing(holder).flatMap(
      (leaf) => this.functionTypesOf(leaf),
    );
    if (held === undefined || others.length > 0) return;
    for (const leaf of NumberPointerConversion.landing(compared)) {
      const { signature, forwarding } = FunctionTypeFacts.matchOf(
        this.functionTypesOf(leaf),
        held,
        this.context,
      );
      if (forwarding !== null) this.forward(leaf, forwarding);
      if (signature === "mismatch") this.rejectCompared(leaf, holder, held);
    }
  }

  /**
   * Reports `leaf` as compared with a value of another function type
   * (E0879). The rule fired here, about the declaration the error names:
   * ADR-029's `compared-function` matrix
   */
  private rejectCompared(
    leaf: TExpression,
    holder: TExpression,
    held: IFunctionTypeFacts,
  ): void {
    const error = CallbackConversion.comparedWithOther(
      leaf,
      holder,
      held,
      this.context,
    );
    this.found.push(error);
    AdrProvenance.record(
      "029",
      leaf.span,
      COMPARED_FUNCTION,
      error.declaredAt ?? "its-position",
    );
  }

  /** The function types a value can be (`FunctionTypeFacts.typesOf`) */
  private functionTypesOf(leaf: TExpression): IFunctionTypeFacts[] {
    return FunctionTypeFacts.typesOf(
      leaf,
      OperandTyper.typeOf(leaf, this.context),
      this.context,
    );
  }

  /**
   * Records the function cnx writes for `leaf` (ADR-029). The rule fired
   * here, for the function the value names, wherever that function is
   * declared: ADR-029's `forwarded-function` matrix
   */
  private forward(leaf: TExpression, forwarding: IFunctionForwarding): void {
    this.forwarded.set(leaf, forwarding);
    AdrProvenance.record(
      "029",
      leaf.span,
      FORWARDED_FUNCTION,
      BindingSite.ofOperands([leaf], this.context),
    );
  }

  private static isCastToStruct(conversion: TTypeAssignmentVerdict): boolean {
    return (
      conversion.kind === "noConversion" && conversion.reason === "castToStruct"
    );
  }

  /** A fact the place's verdict says is there */
  private static required<T>(fact: T | null): T {
    invariant(fact !== null, "a cast to a struct names its struct");
    return fact;
  }

  /**
   * Once every step has run and none rejected the file: a cnx value 2.1 did
   * not type is a compiler defect, reported loudly. Asked only then, since
   * in a rejected file the rule that rejects it explains it.
   */
  public assertEveryValueTyped(): void {
    const first = this.untyped[0];
    invariant(
      first === undefined,
      `2.1 types every cnx value that lands in a place (#1498): '${first?.written}'`,
    );
  }

  /**
   * Each value whose type is its place's own (#1498), as it lands: 2.2
   * passes such an object at its address where a pointer takes one (#2622)
   */
  public sameTypeValues(): ReadonlySet<TExpression> {
    return this.sameType;
  }

  /**
   * ADR-029: each function that lands where its C type spells a number
   * another way than the place's, as it lands, with the function 2.2 writes
   * in the place's type to call it (`IFunctionForwarding`)
   */
  public forwardedFunctions(): ReadonlyMap<TExpression, IFunctionForwarding> {
    return this.forwarded;
  }

  /** E0866's errors, which the whole-array step reports */
  public wholeArrayErrors(): readonly ITypeAssignmentError[] {
    return this.arrayErrors;
  }

  /**
   * Whether `value` is the whole value a site lands, not an operand inside
   * one: a store's value, a compound assignment's, or an argument
   */
  private static lands(
    value: TExpression,
    at: IValueSite,
    positions: IValuePositions,
  ): boolean {
    if (positions.stores.has(value)) return true;
    const site = at.site;
    if (site.kind === "assignment") return site.assignment.value === value;
    if (site.kind !== "argument") return false;
    const op = site.call.ops[site.op];
    return op?.kind === "call" && op.arguments[site.argument] === value;
  }

  /**
   * The place's type as its position writes it; for a value in a list, the
   * element's, without one size for each list it stands in
   */
  private static placeText(
    place: IOperandType,
    position: IValuePosition,
  ): string {
    let written = position.typeText ?? place.typeName ?? "";
    for (let list = 0; list < position.listDepth; list += 1) {
      written = TypeAssignmentAnalyzer.withoutFirstSize(written);
    }
    return written;
  }

  /** `text` without its first `[...]`, or unchanged when it has none */
  private static withoutFirstSize(text: string): string {
    const open = text.indexOf("[");
    const close = open < 0 ? -1 : text.indexOf("]", open);
    return close < 0 ? text : text.slice(0, open) + text.slice(close + 1);
  }

  /**
   * Whether a value a site lands writes a whole `string<N>`: not one element
   * of a list, and for an assignment, a target that is the whole string
   * rather than its characters (`OperandTyper.stringCopyCapacity`)
   */
  private writesWholeString(at: IValueSite, position: IValuePosition): boolean {
    if (position.listDepth > 0) return false;
    return (
      at.site.kind !== "assignment" ||
      OperandTyper.stringCopyCapacity(
        at.site.assignment.target,
        this.context,
      ) !== null
    );
  }

  /**
   * The place a whole array lands in at a site, as E0866 names it; null for
   * an element of a list and for a struct's field, which take only a list
   * (ADR-035, #1782)
   */
  private static arrayPlaceAt(
    at: IValueSite,
    position: IValuePosition,
  ): TArrayPlace | null {
    if (position.listDepth > 0) return null;
    switch (at.site.kind) {
      case "argument":
        return "parameter";
      case "return":
        return "return type";
      case "declaration":
        return "declaration";
      case "assignment":
        return "target";
      default:
        return null;
    }
  }

  /** How a message says a site lands its value */
  private static verbAt(at: IValueSite): TTypeAssignmentVerb {
    if (at.site.kind === "argument") return "pass";
    if (at.site.kind === "return") return "return";
    return "assign";
  }

  /**
   * Reports the error a verdict names for `leaf`: no conversion, or one only
   * a cast may make; whether it named one of no conversion
   */
  private reportConversion(
    leaf: TExpression,
    inputs: { value: TTypeAssignmentValue; facts: ITypeAssignmentPair },
    conversion: TTypeAssignmentVerdict,
    place: IOperandType,
    landing: Pick<ITypeAssignmentReport, "placeText" | "verb" | "site">,
  ): boolean {
    if (conversion.kind === "untypedValue") this.untyped.push(leaf);
    // ADR-029: a pair has one only where the function is of its place's type
    const forwarding = inputs.facts.forwarding;
    if (forwarding !== null) this.forward(leaf, forwarding);
    const report: ITypeAssignmentReport = {
      leaf,
      value: inputs.value,
      place,
      written: CompoundValue.writtenText(leaf, this.sites),
      ...(conversion.kind === "noConversion" && conversion.shape !== undefined
        ? { comparedShape: conversion.shape }
        : {}),
      facts: inputs.facts,
      placeText: landing.placeText,
      verb: landing.verb,
      site: landing.site,
    };
    if (conversion.kind === "noConversion") {
      const reason = conversion.reason;
      invariant(
        reason !== "castToStruct",
        "a cast to a struct is reported once, for the cast",
      );
      const error = TypeAssignmentErrors.ofNoConversion(
        reason,
        report,
        this.context,
      );
      if (reason === "arrayShape" || reason === "arrayElement") {
        this.arrayErrors.push(error);
      } else {
        this.found.push(error);
      }
      return true;
    }
    // A cast is asked for a value with a category: a typed one, or a
    // constant (a length, a header macro)
    if (conversion.kind === "needsCast") {
      this.found.push(
        TypeAssignmentErrors.ofNeedsCast(
          conversion.reason,
          report,
          this.context,
        ),
      );
    }
    return false;
  }
}

export default TypeAssignmentAnalyzer;
