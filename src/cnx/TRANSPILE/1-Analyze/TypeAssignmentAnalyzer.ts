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
 */

import CompoundValue from "./helpers/CompoundValue";
import invariant from "../../utils/invariant";
import BindingSite from "../../utils/BindingSite";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ValidTypeAssignment from "../../utils/ValidTypeAssignment";
import ValidTypeCast from "../../utils/ValidTypeCast";
import type ITypeAssignmentPair from "../../types/ITypeAssignmentPair";
import ConversionText from "./helpers/ConversionText";
import BitFieldText from "../../utils/BitFieldText";
import CNX_TO_C_TYPE_MAP from "../../utils/constants/TypeMappings";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import TypeAssignmentInputs from "./helpers/TypeAssignmentInputs";
import StructConversion from "./helpers/StructConversion";
import EnumConversion from "./helpers/EnumConversion";
import StringConversion from "./helpers/StringConversion";
import type ITypeAssignmentFacts from "../../types/ITypeAssignmentFacts";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import ValuePositions from "./helpers/ValuePositions";
import type IOperandType from "../../types/IOperandType";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type TTypeAssignmentVerdict from "../../types/TTypeAssignmentVerdict";
import type TTypeAssignmentValue from "../../types/TTypeAssignmentValue";

import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ITypeAssignmentError from "./types/ITypeAssignmentError";

/** How a message says the value lands */
type TVerb = "assign" | "pass" | "return" | "cast";

/** Why `ValidTypeAssignment` found no conversion between a value and its place */
type TAnyNoConversion = Extract<
  TTypeAssignmentVerdict,
  { kind: "noConversion" }
>["reason"];

/** The pairs a struct or a C pointer is in, E0969's and E0971's */
type THeld =
  | "numberAtPointer"
  | "pointerAtNumber"
  | "intoStruct"
  | "outOfStruct"
  | "intoEnum"
  | "intoString"
  | "stringAtNumber";

/** E0978's pairs: no conversion exists between the two */
type TNoConversion = Exclude<TAnyNoConversion, THeld | "toStruct">;

/** Why `ValidTypeAssignment` found a conversion only a cast may make */
type TNeedsCast = Extract<
  TTypeAssignmentVerdict,
  { kind: "needsCast" }
>["reason"];

/** A value and the place it lands in, as a message words them */
interface ICastPair {
  readonly written: string;
  readonly value: IOperandType;
  readonly verb: "assign" | "cast";
  /** The place as the message names it: a type, or "a 4-bit field" */
  readonly placeText: string;
  readonly intoBool: boolean;
  readonly intoBitmap: boolean;
  /** The integer that holds a bitmap value, or null for another value */
  readonly holding: string | null;
}

class TypeAssignmentAnalyzer {
  private readonly found: ITypeAssignmentError[] = [];
  private readonly untyped: TExpression[] = [];
  /** Where 2.1 placed each value, read only to word a compound as written */
  private sites: ReadonlyMap<TExpression, IValueSite> = new Map();

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): ITypeAssignmentError[] {
    this.sites = positions.sites;
    for (const [value, at] of positions.sites) {
      this.judgeSite(value, at, positions);
    }
    for (const node of ExpressionNodes.ofProgram(program)) {
      if (node.kind === "cast") this.judgeCast(node);
    }
    return this.found;
  }

  /** Each leaf of a value a site lands, against the place it lands in */
  private judgeSite(
    value: TExpression,
    at: IValueSite,
    positions: IValuePositions,
  ): void {
    if (!TypeAssignmentAnalyzer.lands(value, at, positions)) return;
    const place = TypeAssignmentAnalyzer.placeOf(value, at, positions);
    if (place === null) return;
    const placeText = TypeAssignmentAnalyzer.placeText(value, place, positions);
    const placeFacts = TypeAssignmentInputs.placeFacts(
      place,
      {
        wholeString: this.writesWholeString(value, at, positions),
        window: at.site.kind === "assignment" && at.site.window !== null,
      },
      this.context,
    );
    for (const leaf of NumberPointerConversion.landing(value)) {
      this.reportInvalidTypeAssignment(
        leaf,
        place,
        placeFacts,
        placeText,
        TypeAssignmentAnalyzer.verbAt(at),
        (leafValue, facts) =>
          ValidTypeAssignment.judge(leafValue, place, facts),
      );
    }
  }

  /**
   * A cast, decided before the value it makes lands (`ValidTypeCast`):
   * each leaf of its operand against the type it casts to. A cast to a
   * struct is one error, whatever it casts
   */
  private judgeCast(node: Extract<TExpression, { kind: "cast" }>): void {
    const place = OperandTyper.typeOf(node, this.context);
    if (place === null) return;
    const placeFacts = TypeAssignmentInputs.placeFacts(
      place,
      { wholeString: true, window: false },
      this.context,
    );
    for (const leaf of NumberPointerConversion.landing(node.operand)) {
      const reported = this.reportInvalidTypeAssignment(
        leaf,
        place,
        placeFacts,
        node.type.text,
        "cast",
        (value, facts) => ValidTypeCast.judge(value, place, facts),
      );
      if (reported === "toStruct") {
        this.found.push(
          StructConversion.castToStruct(
            node,
            TypeAssignmentAnalyzer.given(placeFacts.struct),
            this.context,
          ),
        );
        return;
      }
    }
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
   * The type a value lands as: its site's destination, or one element of it
   * for a value in a list. A null destination is a place 2.1 settles no type
   * for -- a C callee's parameter, a bare `string`, a struct it cannot see
   */
  private static placeOf(
    value: TExpression,
    at: IValueSite,
    positions: IValuePositions,
  ): IOperandType | null {
    return at.destination === null
      ? null
      : ValuePositions.landingOf(
          at.destination,
          ValuePositions.at(positions.positions, value),
        );
  }

  /**
   * The place's type as its position writes it; for a value in a list, the
   * element's, without one size for each list it stands in
   */
  private static placeText(
    value: TExpression,
    place: IOperandType,
    positions: IValuePositions,
  ): string {
    const position = ValuePositions.at(positions.positions, value);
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
  private writesWholeString(
    value: TExpression,
    at: IValueSite,
    positions: IValuePositions,
  ): boolean {
    if (ValuePositions.at(positions.positions, value).listDepth > 0) {
      return false;
    }
    return (
      at.site.kind !== "assignment" ||
      OperandTyper.stringCopyCapacity(
        at.site.assignment.target,
        this.context,
      ) !== null
    );
  }

  /** How a message says a site lands its value */
  private static verbAt(at: IValueSite): TVerb {
    if (at.site.kind === "argument") return "pass";
    if (at.site.kind === "return") return "return";
    return "assign";
  }

  /**
   * Asks `judgeTypeAssignment` whether `leaf`'s type may be assigned to the
   * place's, and reports the error its typeAssignmentVerdict names: no conversion, or one
   * only a cast may make. A cast's operand is asked `ValidTypeCast.judge`,
   * every other value `ValidTypeAssignment.judge`
   */
  private reportInvalidTypeAssignment(
    leaf: TExpression,
    place: IOperandType,
    placeFacts: ITypeAssignmentFacts,
    placeText: string,
    verb: TVerb,
    judgeTypeAssignment: (
      value: TTypeAssignmentValue,
      facts: ITypeAssignmentPair,
    ) => TTypeAssignmentVerdict,
  ): "toStruct" | null {
    const value = TypeAssignmentInputs.value(leaf, this.context);
    const facts = {
      value: TypeAssignmentInputs.valueFacts(leaf, value, this.context),
      place: placeFacts,
    };
    const typeAssignmentVerdict = judgeTypeAssignment(value, facts);
    if (typeAssignmentVerdict.kind === "untypedValue") this.untyped.push(leaf);
    if (typeAssignmentVerdict.kind === "noConversion") {
      const reason = typeAssignmentVerdict.reason;
      // The cast's own error, which its caller words once per cast
      if (reason === "toStruct") return reason;
      if (TypeAssignmentAnalyzer.isHeld(reason)) {
        this.found.push(
          TypeAssignmentAnalyzer.HELD_TEXT[reason](
            leaf,
            facts,
            placeText,
            this.context,
          ),
        );
      } else {
        this.report(leaf, reason, placeText, verb);
      }
    }
    // A cast is only asked for a typed value: only a type has a category
    if (typeAssignmentVerdict.kind === "needsCast" && value.kind === "typed") {
      this.reportCast(
        leaf,
        typeAssignmentVerdict.reason,
        value.type,
        place,
        placeText,
        verb,
      );
    }
    return null;
  }

  /**
   * The E0428, E0914, E0923, E0969 and E0971 errors, each in the words its rule's other sites
   * use. Each pair `ValidTypeAssignment` gives the reason for carries the facts its
   * message names, so a missing one is a defect in this file
   */
  private static readonly HELD_TEXT: Readonly<
    Record<
      THeld,
      (
        leaf: TExpression,
        facts: { value: ITypeAssignmentFacts; place: ITypeAssignmentFacts },
        placeText: string,
        context: IAnalysisContext,
      ) => IBaseAnalysisError
    >
  > = {
    numberAtPointer: (leaf, facts, _placeText, context) => {
      const pointer = TypeAssignmentAnalyzer.given(facts.place.pointer);
      return NumberPointerConversion.numberAtPointer(
        leaf,
        TypeAssignmentAnalyzer.given(facts.value.number),
        NumberPointerConversion.writtenAt(pointer.text),
        BindingSite.ofCName(pointer.declared, context),
        context,
      );
    },
    pointerAtNumber: (leaf, facts, _placeText, context) => {
      const pointer = TypeAssignmentAnalyzer.given(facts.value.pointer);
      return NumberPointerConversion.handleAtNumber(
        leaf,
        pointer.text,
        TypeAssignmentAnalyzer.given(facts.place.number),
        BindingSite.ofCName(pointer.declared, context),
      );
    },
    intoStruct: (leaf, facts, _placeText, context) =>
      StructConversion.intoStruct(
        leaf,
        TypeAssignmentAnalyzer.given(facts.place.struct),
        TypeAssignmentAnalyzer.given(
          StructConversion.valueName(
            facts.value.struct,
            facts.value.string === true,
            facts.value.pointer?.text ?? null,
            facts.value.number,
          ),
        ),
        context,
      ),
    intoString: (leaf, _facts, placeText) =>
      StringConversion.intoString(leaf, placeText),
    stringAtNumber: (leaf, _facts, placeText) =>
      StringConversion.stringAtNumber(leaf, placeText),
    intoEnum: (leaf, facts, _placeText, context) =>
      EnumConversion.intoEnum(
        leaf,
        facts.value.enumValue,
        TypeAssignmentAnalyzer.given(facts.place.enumType),
        context,
      ),
    outOfStruct: (leaf, facts, _placeText, context) =>
      StructConversion.outOfStruct(
        leaf,
        TypeAssignmentAnalyzer.given(facts.value.struct),
        facts.place.pointer?.text ??
          TypeAssignmentAnalyzer.given(facts.place.number),
        context,
      ),
  };

  /** Whether a reason is a struct's or a C pointer's pair, E0969 or E0971 */
  private static isHeld(reason: TAnyNoConversion): reason is THeld {
    return Object.hasOwn(TypeAssignmentAnalyzer.HELD_TEXT, reason);
  }

  /** A fact the verdict's reason says is there */
  private static given<T>(fact: T | null): T {
    invariant(
      fact !== null,
      "ValidTypeAssignment gave a reason its facts do not hold",
    );
    return fact;
  }

  private report(
    leaf: TExpression,
    reason: TNoConversion,
    placeText: string,
    verb: TVerb,
  ): void {
    const text = TypeAssignmentAnalyzer.TEXT[reason](
      CompoundValue.writtenText(leaf, this.sites),
      placeText,
    );
    this.found.push({
      code: "E0978",
      span: leaf.span,
      declaredAt: BindingSite.ofOperands([leaf], this.context),
      message: `Cannot ${verb} ${text.what} ${verb === "assign" || verb === "cast" ? "to" : "as"} ${placeText}: ${text.why}`,
      helpText: text.help,
    });
  }

  /**
   * Reports a conversion only a cast may make, in the words every rule that
   * reports its code uses (`ConversionText`)
   */
  private reportCast(
    leaf: TExpression,
    reason: TNeedsCast,
    value: IOperandType,
    place: IOperandType,
    placeText: string,
    verb: TVerb,
  ): void {
    const text = TypeAssignmentAnalyzer.CAST_TEXT[reason]({
      written: CompoundValue.writtenText(leaf, this.sites),
      value,
      // The integer rule says "assign" for an argument and a return too
      verb: verb === "cast" ? "cast" : "assign",
      placeText: BitFieldText.placeName(placeText, place.bitWidth),
      intoBool: place.category === "boolean",
      intoBitmap: place.bitmapTypeName !== null,
      holding: this.holdingType(value),
    });
    this.found.push({
      code: text.code,
      span: leaf.span,
      declaredAt: BindingSite.ofOperands([leaf], this.context),
      message: text.message,
      helpText: text.help,
    });
  }

  /**
   * The cnx name of the unsigned integer that holds a bitmap value
   * (ADR-034), from the backing type 1.3 gave it; null for any other value
   */
  private holdingType(value: IOperandType): string | null {
    if (value.bitmapTypeName === null) return null;
    const backing = this.context.symbols.bitmapBackingType.get(
      value.bitmapTypeName,
    );
    return (
      Object.keys(CNX_TO_C_TYPE_MAP).find(
        (name) => name.startsWith("u") && CNX_TO_C_TYPE_MAP[name] === backing,
      ) ?? null
    );
  }

  /** The code and words of each conversion only a cast may make */
  private static readonly CAST_TEXT: Readonly<
    Record<
      TNeedsCast,
      (pair: ICastPair) => { code: string; message: string; help: string }
    >
  > = {
    category: (pair) => ({
      code: "E0945",
      message: ConversionText.category(
        ConversionText.categoryName(
          pair.value.category,
          pair.value.bitmapTypeName !== null,
        ),
        pair.placeText,
        pair.written,
      ),
      help: ConversionText.categoryHelp(
        pair.value.category,
        pair.holding !== null,
        ConversionText.placeKind(pair.intoBool, pair.intoBitmap),
        `(${pair.placeText})value`,
      ),
    }),
    floatToInteger: (pair) => ({
      code: "E0891",
      message: ConversionText.floatToInteger(
        pair.value.typeName ?? "",
        pair.placeText,
      ),
      help: "A bitmap takes only an integer, which supplies each field's bits (ADR-034): convert the value to one first, with a cast, which saturates",
    }),
    narrowing: (pair) => ({
      code: "E0869",
      message: ConversionText.narrowing(
        pair.verb,
        pair.value.typeName ?? "",
        pair.placeText,
      ),
      help: ConversionText.fromBitmapHelp(pair.holding),
    }),
    signChange: (pair) => ({
      code: "E0869",
      message: ConversionText.signChange(
        pair.verb,
        pair.value.typeName ?? "",
        pair.placeText,
      ),
      help: ConversionText.fromBitmapHelp(pair.holding),
    }),
    floatNarrowing: (pair) => ({
      code: "E0959",
      message: ConversionText.floatNarrowing(pair.written),
      help: ConversionText.floatNarrowingHelp(),
    }),
    floatOperandNarrowing: (pair) => ({
      code: "E0959",
      message: ConversionText.floatOperandNarrowing(pair.written),
      help: ConversionText.floatOperandNarrowingHelp(),
    }),
  };

  /** What each pair's message says, by the reason `ValidTypeAssignment` gave */
  private static readonly TEXT: Readonly<
    Record<
      TNoConversion,
      (
        written: string,
        place: string,
      ) => { what: string; why: string; help: string }
    >
  > = {
    function: (written) => ({
      what: `function '${written}'`,
      why: "a function is not a value of any other type (ADR-029)",
      help: `Call it to use its result: ${written}()`,
    }),
    notFunction: (written) => ({
      what: `'${written}'`,
      why: "a place of a function type takes only a function (ADR-029)",
      help: "Name a function with the signature the place takes",
    }),
    array: (written) => ({
      what: `array '${written}'`,
      why: "a whole array converts to no single value (ADR-024)",
      help: `Name one element: ${written}[index]`,
    }),
    string: (written) => ({
      what: `string '${written}'`,
      why: "a cast converts a number, and a string is not one (ADR-024)",
      help: written.startsWith('"')
        ? "Write the character as a character literal, as 'a'"
        : `Read one character: ${written}[index]`,
    }),
    toString: (written) => ({
      what: `'${written}'`,
      why: "a cast converts a number, and makes no string (ADR-024, ADR-045)",
      help: "Assign the value to a string<N> instead of casting it",
    }),
  };
}

export default TypeAssignmentAnalyzer;
