/**
 * #1498: the one judging step. Every value that lands in a place -- an
 * initializer, an assignment's value, a compound assignment's, a return
 * value, a struct field's, a list element, an argument -- and every cast's
 * operand is asked `TypeFit.judge` once, whatever scope it is written in.
 * Ternary arms and parentheses land where the value they make up lands.
 *
 * It reports E0978, the pairs between which no conversion exists. The pairs
 * other rules still decide are theirs until they move into `TypeFit` (the
 * #1498 plan's Step 3).
 */

import invariant from "../../utils/invariant";
import BindingSite from "../../utils/BindingSite";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import TypeFit from "../../utils/TypeFit";
import ExpressionShape from "../../utils/ExpressionShape";
import ConversionText from "./helpers/ConversionText";
import BitFieldText from "../../utils/BitFieldText";
import CNX_TO_C_TYPE_MAP from "../../utils/constants/TypeMappings";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import StructConversion from "./helpers/StructConversion";
import ScalarPlace from "./helpers/ScalarPlace";
import type IFitFacts from "../../types/IFitFacts";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import ValuePositions from "./helpers/ValuePositions";
import BareEnumMemberAnalyzer from "./BareEnumMemberAnalyzer";
import type IOperandType from "../../types/IOperandType";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";
import type TFitValue from "../../types/TFitValue";
import type TFitVerdict from "../../types/TFitVerdict";

import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type ITypeFitError from "./types/ITypeFitError";

/** How a message says the value lands */
type TVerb = "assign" | "pass" | "return" | "cast";

/** Why `TypeFit` found no conversion between a value and its place */
type TAnyNoConversion = Extract<
  TFitVerdict,
  { kind: "noConversion" }
>["reason"];

/** The pairs a struct or a C pointer is in, E0969's and E0971's */
type THeld =
  | "numberAtPointer"
  | "pointerAtNumber"
  | "intoStruct"
  | "outOfStruct";

/** E0978's pairs: no conversion exists between the two */
type TNoConversion = Exclude<TAnyNoConversion, THeld>;

/** Why `TypeFit` found a conversion only a cast may make */
type TNeedsCast = Extract<TFitVerdict, { kind: "needsCast" }>["reason"];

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

class TypeFitAnalyzer {
  private readonly found: ITypeFitError[] = [];
  private readonly untyped: TExpression[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): ITypeFitError[] {
    for (const [value, at] of positions.sites) {
      if (!TypeFitAnalyzer.lands(value, at, positions)) continue;
      const place = TypeFitAnalyzer.placeOf(value, at, positions);
      if (place === null) continue;
      const placeText = TypeFitAnalyzer.placeText(value, place, positions);
      for (const leaf of NumberPointerConversion.landing(value)) {
        this.judge(leaf, place, placeText, TypeFitAnalyzer.verbAt(at));
      }
    }
    for (const node of ExpressionNodes.ofProgram(program)) {
      if (node.kind !== "cast") continue;
      const place = OperandTyper.typeOf(node, this.context);
      if (place === null) continue;
      for (const leaf of NumberPointerConversion.landing(node.operand)) {
        this.judge(leaf, place, node.type.text, "cast");
      }
    }
    return this.found;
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
      written = TypeFitAnalyzer.withoutFirstSize(written);
    }
    return written;
  }

  /** `text` without its first `[...]`, or unchanged when it has none */
  private static withoutFirstSize(text: string): string {
    const open = text.indexOf("[");
    const close = open < 0 ? -1 : text.indexOf("]", open);
    return close < 0 ? text : text.slice(0, open) + text.slice(close + 1);
  }

  /** How a message says a site lands its value */
  private static verbAt(at: IValueSite): TVerb {
    if (at.site.kind === "argument") return "pass";
    if (at.site.kind === "return") return "return";
    return "assign";
  }

  private judge(
    leaf: TExpression,
    place: IOperandType,
    placeText: string,
    verb: TVerb,
  ): void {
    const value = this.fitValueOf(leaf);
    const facts = {
      value: this.valueFacts(leaf, value),
      place: this.placeFacts(place),
    };
    const verdict = TypeFit.judge(
      value,
      place,
      verb === "cast" ? "cast" : "store",
      facts,
    );
    if (verdict.kind === "untypedValue") this.untyped.push(leaf);
    if (verdict.kind === "noConversion") {
      const reason = verdict.reason;
      if (TypeFitAnalyzer.isHeld(reason)) {
        this.found.push(
          TypeFitAnalyzer.HELD_TEXT[reason](leaf, facts, this.context),
        );
      } else {
        this.report(leaf, reason, placeText, verb);
      }
    }
    // A cast is only asked for a typed value: only a type has a category
    if (verdict.kind === "needsCast" && value.kind === "typed") {
      this.reportCast(leaf, verdict.reason, value.type, place, placeText, verb);
    }
  }

  /** What `TypeFit` judges for `leaf`: its type, or why it has none */
  private fitValueOf(leaf: TExpression): TFitValue {
    const type = OperandTyper.typeOf(leaf, this.context);
    if (type !== null) {
      return {
        kind: "typed",
        type,
        evaluated: ExpressionShape.isEvaluated(leaf),
      };
    }
    if (leaf.kind === "structInitializer") {
      return { kind: "untypedLiteral", literal: "struct" };
    }
    if (leaf.kind === "arrayInitializer") {
      return { kind: "untypedLiteral", literal: "list" };
    }
    if (leaf.kind === "literal" && leaf.literalKind === "string") {
      return { kind: "untypedLiteral", literal: "string" };
    }
    if (leaf.kind === "literal" && leaf.literalKind === "null") {
      return { kind: "untypedLiteral", literal: "null" };
    }
    if (this.readsHeaderValue(leaf)) return { kind: "leftToC" };
    if (
      leaf.kind === "identifier" &&
      BareEnumMemberAnalyzer.namesBareMember(leaf, this.context)
    ) {
      return { kind: "bareEnumMember" };
    }
    if (this.isConstant(leaf)) return { kind: "constant" };
    return this.namesHeaderMacro(leaf)
      ? { kind: "leftToC" }
      : { kind: "cnxUntyped" };
  }

  /**
   * Whether C types `leaf`, which cnx reads no type of: a header's value, or
   * a value reached through a header's type cnx does not read -- an element
   * of a pointer typedef (#2497), `data[i]` on a `CsiBytes data`
   */
  private readsHeaderValue(leaf: TExpression): boolean {
    if (OperandTyper.rootOfTarget(leaf, this.context)?.kind === "foreign") {
      return true;
    }
    return OperandTyper.chainOf(leaf, this.context).steps.some(
      (step) => step.before?.unreadHeaderType === true,
    );
  }

  /**
   * Whether `leaf` is a header's macro, or a call of one, which the
   * preprocessor expands: `WIDGET_SCALE(4)`. A header's integer macro is a
   * constant, which `isConstant` reads first.
   */
  private namesHeaderMacro(leaf: TExpression): boolean {
    const root = leaf.kind === "postfix" ? leaf.primary : leaf;
    return (
      root.kind === "identifier" &&
      this.context.program.seesHeaderMacro(this.context.sourceFile, root.name)
    );
  }

  /**
   * Whether `leaf` is a number cnx gives no declared type: a chain whose
   * last step reads a length property, as the typer recorded it, or a
   * header's integer macro
   */
  private isConstant(leaf: TExpression): boolean {
    if (OperandTyper.chainOf(leaf, this.context).steps.at(-1)?.property) {
      return true;
    }
    return (
      leaf.kind === "identifier" &&
      this.context.program.headerMacro(this.context.sourceFile, leaf.name)
        ?.kind === "integer"
    );
  }

  /**
   * Reports the pair in the author's own spelling: the value as written, and
   * the place's type as its position or cast writes it
   */
  /**
   * What 2.1 knows of a value besides its type: the struct it is, the C
   * pointer it holds, the number it is, and whether it is a string, each
   * as the rule that owns it answers (`StructConversion`,
   * `NumberPointerConversion`)
   */
  private valueFacts(leaf: TExpression, value: TFitValue): IFitFacts {
    const typed = value.kind === "typed" ? value.type : null;
    const held = NumberPointerConversion.heldPointer(leaf, typed, this.context);
    return {
      struct: StructConversion.structOf(typed, this.context),
      pointer:
        held === null ? null : { text: held.text, declared: held.declared },
      number: NumberPointerConversion.numberName(leaf, typed, this.context),
      string: OperandTyper.isStringValue(leaf, this.context) === true,
    };
  }

  /** What 2.1 knows of a place besides its type, as `valueFacts` says */
  private placeFacts(place: IOperandType): IFitFacts {
    return {
      struct: StructConversion.structOf(place, this.context),
      pointer: NumberPointerConversion.pointerPlace(place, this.context),
      number: ScalarPlace.numberType(place),
      string: false,
    };
  }

  /**
   * The E0969 and E0971 errors, each in the words its rule's other sites
   * use. Each pair `TypeFit` gives the reason for carries the facts its
   * message names, so a missing one is a defect in this file
   */
  private static readonly HELD_TEXT: Readonly<
    Record<
      THeld,
      (
        leaf: TExpression,
        facts: { value: IFitFacts; place: IFitFacts },
        context: IAnalysisContext,
      ) => IBaseAnalysisError
    >
  > = {
    numberAtPointer: (leaf, facts, context) => {
      const pointer = TypeFitAnalyzer.given(facts.place.pointer);
      return NumberPointerConversion.numberAtPointer(
        leaf,
        TypeFitAnalyzer.given(facts.value.number),
        NumberPointerConversion.writtenAt(pointer.text),
        BindingSite.ofCName(pointer.declared, context),
        context,
      );
    },
    pointerAtNumber: (leaf, facts, context) => {
      const pointer = TypeFitAnalyzer.given(facts.value.pointer);
      return NumberPointerConversion.handleAtNumber(
        leaf,
        pointer.text,
        TypeFitAnalyzer.given(facts.place.number),
        BindingSite.ofCName(pointer.declared, context),
      );
    },
    intoStruct: (leaf, facts, context) =>
      StructConversion.intoStruct(
        leaf,
        TypeFitAnalyzer.given(facts.place.struct),
        TypeFitAnalyzer.given(
          StructConversion.valueName(
            facts.value.struct,
            facts.value.string,
            facts.value.pointer?.text ?? null,
            facts.value.number,
          ),
        ),
        context,
      ),
    outOfStruct: (leaf, facts, context) =>
      StructConversion.outOfStruct(
        leaf,
        TypeFitAnalyzer.given(facts.value.struct),
        facts.place.pointer?.text ?? TypeFitAnalyzer.given(facts.place.number),
        context,
      ),
  };

  /** Whether a reason is a struct's or a C pointer's pair, E0969 or E0971 */
  private static isHeld(reason: TAnyNoConversion): reason is THeld {
    return Object.hasOwn(TypeFitAnalyzer.HELD_TEXT, reason);
  }

  /** A fact the verdict's reason says is there */
  private static given<T>(fact: T | null): T {
    invariant(fact !== null, "TypeFit gave a reason its facts do not hold");
    return fact;
  }

  private report(
    leaf: TExpression,
    reason: TNoConversion,
    placeText: string,
    verb: TVerb,
  ): void {
    const text = TypeFitAnalyzer.TEXT[reason](leaf.written, placeText);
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
    const text = TypeFitAnalyzer.CAST_TEXT[reason]({
      written: leaf.written,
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
  };

  /** What each pair's message says, by the reason `TypeFit` gave */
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
      help: `Read one character: ${written}[index]`,
    }),
    toString: (written) => ({
      what: `'${written}'`,
      why: "a cast converts a number, and makes no string (ADR-024, ADR-045)",
      help: "Assign the value to a string<N> instead of casting it",
    }),
  };
}

export default TypeFitAnalyzer;
