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
 * ADR-029: a comparison (`=`, `!=`) holds a function to what a landing does
 * (`FunctionComparison`): E0879 for another signature, E0978 for a number,
 * E0880 for a named callback type beside a value of another. A place given
 * `millis` holds the function cnx wrote to call it where C spells a number
 * of theirs two ways, so `place = millis` compares it with that function,
 * not with `millis`, which is of another C type and another address.
 */

import CompoundValue from "./helpers/CompoundValue";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import BindingSite from "../../utils/BindingSite";
import invariant from "../../utils/invariant";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ValidTypeAssignment from "../../utils/ValidTypeAssignment";
import ValidTypeCast from "../../utils/ValidTypeCast";
import CallbackConversion from "./helpers/CallbackConversion";
import FunctionComparison from "./helpers/FunctionComparison";
import FunctionTypeFacts from "./helpers/FunctionTypeFacts";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import TypeAssignmentErrors from "./helpers/TypeAssignmentErrors";
import TypeAssignmentInputs from "./helpers/TypeAssignmentInputs";
import StructConversion from "./helpers/StructConversion";
import ValuePositions from "./helpers/ValuePositions";
import type IFileTyping from "../../types/IFileTyping";
import type IFunctionForwarding from "../../types/IFunctionForwarding";
import type IOperandType from "../../types/IOperandType";
import type ITypeAssignmentPair from "../../types/ITypeAssignmentPair";
import type IValuePosition from "../../types/IValuePosition";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ITypeAssignmentError from "./types/ITypeAssignmentError";
import type TArrayPlace from "../../types/TArrayPlace";
import type TTypeAssignmentVerb from "./types/TTypeAssignmentVerb";
import type ITypeAssignmentReport from "./types/ITypeAssignmentReport";
import type IPickedOverload from "./types/IPickedOverload";

/** A cast, `(T)e` */
type TCast = Extract<TExpression, { kind: "cast" }>;

/**
 * ADR-029: the matrix of the rule that a function whose C type spells a
 * number another way than its place's is called through one cnx writes
 */
const FORWARDED_FUNCTION = "forwarded-function";

/**
 * ADR-029: the matrix of the rule that a comparison holds a function to what
 * a landing does
 */
const COMPARED_FUNCTION = "compared-function";

/**
 * ADR-029: the matrix of the rule that a name a C++ run's overloads share is
 * cast to the type that picks its function
 */
const PICKED_OVERLOAD = "picked-overload";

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
  /**
   * Each name a C++ run's overloads share that is cast to the C type that
   * picks its function (ADR-029), which 2.2 reads
   */
  private readonly picked = new Map<TExpression, string>();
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
    const verb = TypeAssignmentAnalyzer.verbAt(at);
    const leaves = NumberPointerConversion.landing(value);
    // A value of more than one leaf is a ternary, and each leaf an arm
    const isTernary = leaves.length > 1;
    if (at.destination === null) {
      // 2.1 reads no type of the place, such as a variable a header read as
      // C++ declares, and judges no value against it
      if (isTernary) this.rejectUnpickedArms(leaves, verb);
      return;
    }
    const position = ValuePositions.at(positions.positions, value);
    const place = ValuePositions.landingOf(at.destination, position);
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
    for (const leaf of leaves) {
      if (rejectedCasts.has(leaf)) continue;
      const inputs = TypeAssignmentInputs.of(leaf, placeFacts, this.context);
      const conversion = ValidTypeAssignment.judge(
        inputs.value,
        place,
        inputs.facts,
      );
      if (conversion.kind === "same") this.sameType.add(leaf);
      const report = this.reportOf(leaf, inputs, conversion, place, {
        placeText,
        verb,
        site: at.site,
      });
      const isRejected = this.reportConversion(report, conversion);
      if (isTernary && !isRejected) this.pickArm(report, verb);
    }
  }

  /**
   * [over.over]: C++ picks an overload by the place a name lands in, and an
   * arm of `?:` lands in none of C++'s. Such an arm is cast to the function
   * type of the place the ternary lands in, and is E0978 where 2.1 reads
   * none (`FunctionTypeFacts.pickOf`, which a comparison asks too)
   */
  private pickArm(
    report: ITypeAssignmentReport,
    verb: TTypeAssignmentVerb,
  ): void {
    const pick = FunctionTypeFacts.pickOf(
      report.facts.value.function,
      report.facts.place.function,
    );
    if (pick.kind === "cast") {
      this.pick({
        leaf: report.leaf,
        castTo: pick.to,
        pickedBy: CallbackConversion.placeSite(report, this.context),
      });
    }
    if (pick.kind === "unpicked") {
      this.found.push(CallbackConversion.landedUnpicked(report.leaf, verb));
    }
  }

  /**
   * The arms of a ternary that lands in a place 2.1 reads no type of: E0978
   * for each that is a name a C++ run's overloads share, which no type
   * picks a function of there (`pickArm`)
   */
  private rejectUnpickedArms(
    arms: ReadonlyArray<TExpression>,
    verb: TTypeAssignmentVerb,
  ): void {
    for (const arm of arms) {
      const types = FunctionTypeFacts.typesOf(
        arm,
        OperandTyper.typeOf(arm, this.context),
        this.context,
      );
      if (FunctionTypeFacts.pickOf(types, null).kind === "unpicked") {
        this.found.push(CallbackConversion.landedUnpicked(arm, verb));
      }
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
      const report = this.reportOf(leaf, inputs, conversion, place, {
        placeText: node.type.text,
        verb: "cast",
        site: null,
      });
      rejected = this.reportConversion(report, conversion) || rejected;
    }
    return rejected;
  }

  /**
   * ADR-029: what a comparison holds a function to (`FunctionComparison`).
   * Each rejection is the rule firing, about the declaration the error
   * names: ADR-029's `compared-function` matrix
   */
  private checkComparedPair(left: TExpression, right: TExpression): void {
    const { forwarded, picked, errors } = FunctionComparison.judge(
      left,
      right,
      this.context,
    );
    for (const [leaf, forwarding] of forwarded) this.forward(leaf, forwarding);
    for (const each of picked) this.pick(each);
    for (const error of errors) {
      this.found.push(error);
      AdrProvenance.record(
        "029",
        error.span,
        COMPARED_FUNCTION,
        error.declaredAt ?? "its-position",
      );
    }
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

  /**
   * Records the C type a name a C++ run's overloads share is cast to where
   * C++ picks no function by the place it stands in (ADR-029). The rule
   * fired here, for the function type that picks, wherever that type is
   * declared: ADR-029's `picked-overload` matrix
   */
  private pick({ leaf, castTo, pickedBy }: IPickedOverload): void {
    this.picked.set(leaf, castTo);
    AdrProvenance.record(
      "029",
      leaf.span,
      PICKED_OVERLOAD,
      pickedBy ?? "its-position",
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
   * What the one type check decided of the file's values that 2.2 reads, as
   * the file's typing holds each (`IFileTyping`). 2.1 and the tests that
   * plan a file both take the whole of it, so a verdict added here reaches
   * 2.2 from one place
   */
  public decided(): Pick<
    IFileTyping,
    "sameTypeValues" | "forwardedFunctions" | "pickedOverloads"
  > {
    return {
      sameTypeValues: this.sameType,
      forwardedFunctions: this.forwarded,
      pickedOverloads: this.picked,
    };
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

  /** One leaf landing in one place, as an error about the pair words it */
  private reportOf(
    leaf: TExpression,
    inputs: { value: TTypeAssignmentValue; facts: ITypeAssignmentPair },
    conversion: TTypeAssignmentVerdict,
    place: IOperandType,
    landing: Pick<ITypeAssignmentReport, "placeText" | "verb" | "site">,
  ): ITypeAssignmentReport {
    return {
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
  }

  /**
   * Reports the error a verdict names for a leaf: no conversion, or one only
   * a cast may make; whether it named one of no conversion
   */
  private reportConversion(
    report: ITypeAssignmentReport,
    conversion: TTypeAssignmentVerdict,
  ): boolean {
    const leaf = report.leaf;
    if (conversion.kind === "untypedValue") this.untyped.push(leaf);
    // ADR-029: a pair has one only where the function is of its place's type
    const forwarding = report.facts.forwarding;
    if (forwarding !== null) this.forward(leaf, forwarding);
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
