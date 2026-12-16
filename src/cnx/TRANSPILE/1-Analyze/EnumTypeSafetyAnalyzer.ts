/**
 * ADR-017 enum type safety: E0428 (assignment) and E0434 (comparison).
 *
 * #1322. This replaces EIGHT throws in `output/` -- five in
 * `EnumAssignmentValidator` and three in `BinaryExprUtils` -- all driven by one
 * 248-line resolver that answered "what enum type is this expression?" by
 * splitting the expression's SOURCE TEXT on `.`.
 *
 * ## The three fallbacks were one decision
 *
 * `Cannot assign non-enum value to T enum` was thrown from three arms, each
 * reached by a different shape of dotted text: a `this.` path, a path of three
 * or more components, and a path of two. They are not three rules. They are one
 * rule -- the value is not of the target enum type -- reached after the text
 * split failed to prove otherwise. Written as one question about a resolved
 * type, the arms disappear.
 *
 * ## The holes that asking about characters left
 *
 * The text split could only recognize what it had patterns for, so everything
 * else fell through as accepted. Verified by probe, each of these compiled and
 * emitted C:
 *
 *     State a <- flag;      // a bool
 *     State b <- x;         // an f32
 *     State c <- f();       // a call returning u32
 *     State d <- 1 + 1;     // emitted `State d = 2;`
 *
 * The last is the sharpest: ADR-017 lists `s <- 1;` as an ERROR, and the only
 * reason `1 + 1` was not one is that the check matched the source text against a pattern for a
 * bare integer literal while constant folding happens later, in codegen. A
 * rule with a hole is worse than no rule, because people trust it.
 *
 * Resolving the value's declared TYPE instead closes all four, and closes them
 * the same way, because they were never four cases.
 *
 * ## Why it does not reject what it cannot resolve
 *
 * An unresolved name is another diagnostic's to report -- E0427 already does --
 * so an unresolvable value is passed over rather than guessed at. That is the
 * same conservatism `CompoundAssignmentAnalyzer` needed, and for the same
 * reason: the alternative is a diagnostic that fires on valid code whenever the
 * resolver has a gap.
 *
 * Every type -- a value's, a target's, a declaration's written type -- comes
 * from the one operand typer (#1668), and every assignment site is read, `for`
 * headers included (#1726) -- a `for` header's declaration too. Every site is
 * read off 1.2's syntax (#1991).
 *
 * ## One judgment of a value flowing into a type (#2623)
 *
 * E0428 was checked where a value was declared or assigned, and nowhere else:
 * `takeMode(3)`, `return 3` and `h <- {m: 3}` compiled, and the C++ output
 * failed g++. It is now one judgment, `checkFlow`, applied wherever a value
 * lands: an initializer, an assignment, a call argument, a `return`, a struct
 * literal's field, each arm of a ternary and each element of a list. An
 * integer header macro is the integer it expands to (ADR-024, #2424), folded
 * by the evaluator E0868 uses. The same judgment holds a constant flowing
 * into a whole bitmap to its enum-typed fields (#2583), an initializer's
 * included.
 */

import type IClampedBitmapWrites from "../../types/IClampedBitmapWrites";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import BindingSite from "../../utils/BindingSite";
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import ExpressionShape from "../../utils/ExpressionShape";
import ConstExprLowering from "../../utils/ConstExprLowering";
import WholeBitmapOperation from "../../utils/WholeBitmapOperation";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import invariant from "../../utils/invariant";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import StatementNodes from "../../utils/StatementNodes";
import EnumValueResolver from "./EnumValueResolver";
import FlowTarget from "./helpers/FlowTarget";
import type IUnknownBitmapValue from "./types/IUnknownBitmapValue";
import BitmapConstants from "./helpers/BitmapConstants";
import KnownBits from "./helpers/KnownBits";
import type IBitmapConstant from "./types/IBitmapConstant";
import ValuePositions from "./helpers/ValuePositions";
import type IBitmapFieldLayout from "../../types/IBitmapFieldLayout";
import type IFlowTarget from "./types/IFlowTarget";
import type IKnownBits from "./types/IKnownBits";
import type IComputedOperation from "../../types/IComputedOperation";
import type IValuePositions from "../../types/IValuePositions";
import type IWholeBitmapOperations from "../../types/IWholeBitmapOperations";
import IEnumTypeSafetyError from "./types/IEnumTypeSafetyError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import type TBinaryExpression from "../../types/syntax/TBinaryExpression";
import type TExpression from "../../types/syntax/TExpression";
import CompoundOperator from "../../utils/CompoundOperator";
import SourceOrder from "../../utils/SourceOrder";

/**
 * ADR-034's matrix rule for E0428 on a value whose bits at an enum-typed
 * field are known and are no member, the name its rule table carries
 */
const ENUM_FIELD_CONSTANT = "enum-field-constant";
const ASSIGN_HELP =
  "ADR-017: an enum is its own type, not an integer. Assign one of its members, or convert explicitly with a cast.";
const BITS_HELP =
  "ADR-034: a field typed by an enum takes a whole member of its enum, and a bit or a bit range of it is an integer. Assign a member to the whole field.";
const WHOLE_HELP =
  "ADR-034: a field typed by an enum holds a member of its enum. Write a constant whose bits there are a member's, or write the member to the field.";
const FIXED_HELP =
  "ADR-034: a field typed by an enum holds a member of its enum, and the constants in this value fix every bit of the field whatever the bitmap held. Use constants that leave some of the field's bits to the bitmap, or write the member to the field.";
const NEGATIVE_HELP =
  "A bitmap's backing type is unsigned, as a u8 is (ADR-024). Write the constant as the bits it sets: 0xFF, not -1.";
const OVERFLOW_HELP =
  "ADR-044: a value known at compile time must fit the bitmap's width. Write a value that fits, or compute it in an integer wide enough and take the bits you mean with [start, width].";
const COMPARE_HELP =
  "ADR-017: an enum is its own type, not an integer. Compare it with a member of the same enum, or cast explicitly.";

class EnumTypeSafetyCheck {
  private readonly found: IEnumTypeSafetyError[] = [];
  private readonly clamped = new Map<TExpression, string>();
  private readonly clampedArguments = new Map<TExpression, string>();
  private readonly clampedCompounds = new Map<IAssignmentSyntax, string>();
  private readonly folded = new Map<TExpression, bigint>();
  private readonly unknown = new Map<TExpression, IUnknownBitmapValue>();
  /** E0910 for each operation whose exact result leaves its bitmap's width */
  private readonly overflowed = new Map<TExpression, IEnumTypeSafetyError>();
  /** Each negative operand E0868 is reported for, once however often folded */
  private readonly negative = new Set<TExpression>();
  /** The bitmap consts whose value is being folded, so none is folded twice */
  private readonly folding = new Set<IBitmapConstant>();

  public constructor(
    private readonly values: EnumValueResolver,
    private readonly context: IAnalysisContext,
    private readonly positions: IValuePositions,
    private readonly wholeBitmap: IWholeBitmapOperations,
    private readonly constants: ReadonlyMap<object, IBitmapConstant>,
  ) {}

  public errors(): IEnumTypeSafetyError[] {
    return [...this.found, ...this.overflowed.values()];
  }

  /**
   * E0910 (ADR-044 "Compile time first"): every whole-bitmap operation in
   * the file is folded, wherever its result goes -- a write, a compound's
   * value, a comparison's operand -- so one whose exact result leaves its
   * bitmap's width is reported whether or not a value written whole
   * reaches it
   */
  public checkOperations(): void {
    for (const [operation, bitmap] of this.wholeBitmap.operations) {
      if (operation.kind === "binary") this.foldLevel(bitmap, operation);
    }
  }

  /** Each run-time value and compound result clamped into a whole bitmap */
  public clampedWrites(): IClampedBitmapWrites {
    return {
      values: this.clamped,
      arguments: this.clampedArguments,
      compounds: this.clampedCompounds,
      folded: this.folded,
    };
  }

  /**
   * Each value written whole to a bitmap with an enum-typed field that the
   * fold does not know, as placed, with the operands it knows nothing of
   */
  public unknownValues(): ReadonlyMap<TExpression, IUnknownBitmapValue> {
    return this.unknown;
  }

  /**
   * Each divisor of a whole-bitmap `/` or `%`, in an operation or a compound,
   * that the fold knows C divides by as 0 (`KnownBits.isZeroDivisor`): one
   * reduced to the bitmap's width, which the constant fold reads at its own
   * value, so ADR-051's E0800 and E0802 see it only here
   */
  public zeroDivisors(): ReadonlySet<TExpression> {
    const zero = new Set<TExpression>();
    for (const [operation, bitmap] of this.wholeBitmap.operations) {
      if (operation.kind !== "binary") continue;
      operation.operators.forEach((operator, index) => {
        const divisor = operation.operands[index + 1];
        if (this.dividesByZero(bitmap, operator, divisor, operation)) {
          zero.add(divisor);
        }
      });
    }
    for (const [site, bitmap] of this.wholeBitmap.compounds) {
      const operator = CompoundOperator.binaryOf(site.operator) ?? "";
      if (this.dividesByZero(bitmap, operator, site.value, site)) {
        zero.add(site.value);
      }
    }
    return zero;
  }

  private dividesByZero(
    bitmap: string,
    operator: string,
    divisor: TExpression,
    operation: TExpression | IAssignmentSyntax,
  ): boolean {
    if (operator !== "/" && operator !== "%") return false;
    if (divisor.kind === "missing") return false;
    const bits = this.knownBitsOf(bitmap, divisor);
    return (
      bits !== null &&
      KnownBits.isZeroDivisor(
        bits,
        this.widthOf(bitmap),
        this.computedAt(operation),
      )
    );
  }

  /** Every variable declaration: global, scope member, local, `for` header */
  /** `State s <- value;` -- the declared type names the target. */
  /** Whether `value` reads a bitmap const whose every bit the fold knows is 0 */
  public isZeroConstant(value: TExpression): boolean {
    return this.constantOf(value) === 0n;
  }

  public checkDeclaration(declaration: IVariableDeclarationSyntax): void {
    if (declaration.initializer === null) return;
    this.checkFlow(
      FlowTarget.ofType(
        ValuePositions.destinationOf(
          this.positions.sites,
          declaration.initializer,
        ),
      ),
      declaration.initializer,
    );
  }

  /** `s <- value;`, in a statement or a `for` header */
  public checkSite(site: IAssignmentSyntax): void {
    this.checkBitsWritten(site);
    // Only a plain `<-` assigns a whole value. A compound operator on an
    // enum-typed field is E0925's (`OperatorOperandAnalyzer`), and reporting
    // both would be two diagnostics for one mistake.
    if (site.operator !== "<-") {
      this.checkCompoundOnBitmap(site);
      return;
    }
    this.checkFlow(
      FlowTarget.ofType(ValuePositions.assignedTo(this.positions.sites, site)),
      site.value,
    );
  }

  /**
   * A value placed by its position (#1618): a return, a call argument, or a
   * struct literal's field
   */
  public checkPlaced(value: TExpression): void {
    const at = this.positions.sites.get(value);
    if (at === undefined) return;
    const site = at.site;
    if (site.kind === "return") {
      this.checkFlow(FlowTarget.ofType(at.destination), value);
      return;
    }
    if (site.kind !== "argument" && site.kind !== "field") return;
    this.checkFlow(
      FlowTarget.ofPosition(
        ValuePositions.at(this.positions.positions, value),
        this.context,
      ),
      value,
    );
  }

  /**
   * The one judgment of a value flowing into a type (#2623, #2583): an
   * integer into an enum is E0428 (ADR-017), and a constant into a bitmap
   * whose field would hold no member of its enum is E0428 (derived from
   * ADR-034 rule 2). A ternary flows each arm, and a list each element.
   */
  private checkFlow(
    target: IFlowTarget | null,
    value: TExpression,
    placed: TExpression = value,
  ): void {
    if (target === null) return;
    switch (value.kind) {
      case "parenthesized":
        this.checkFlow(target, value.expression, placed);
        return;
      case "ternary":
        this.checkFlow(target, value.whenTrue, placed);
        this.checkFlow(target, value.whenFalse, placed);
        return;
      case "arrayInitializer": {
        if (target.dimensions === 0) return;
        const element = { ...target, dimensions: target.dimensions - 1 };
        for (const listed of value.elements) this.checkFlow(element, listed);
        if (value.fill) this.checkFlow(element, value.fill);
        return;
      }
      default:
        break;
    }
    if (target.dimensions > 0) return;
    if (target.enumType !== null) {
      this.checkEnumValue(target.enumType, value);
    } else if (target.bitmapType !== null) {
      this.checkWholeBitmap(target.bitmapType, value, placed);
    }
  }

  /**
   * E0428 (#2583, derived from ADR-034 rule 2): a write to a bit or a bit
   * range of a field typed by an enum puts an integer into the enum --
   * `s.MODE[0, 2] <- 3` can store a pattern no member has, which rule 2
   * rejects when written to the whole field. A compound operator on a
   * subscript is E0857's.
   */
  private checkBitsWritten(site: IAssignmentSyntax): void {
    if (site.operator !== "<-" || site.target.kind !== "postfix") return;
    for (const step of OperandTyper.chainOf(site.target, this.context).steps) {
      const typed = step.enumField;
      if (typed?.use !== "bits") continue;
      const enumType = typed.enumType;
      this.found.push({
        code: "E0428",
        span: site.value.span,
        declaredAt: BindingSite.ofCName(enumType, this.context),
        message: `Cannot write bits of field '${typed.field.fieldName}': it holds the enum '${enumType}'`,
        helpText: BITS_HELP,
      });
    }
  }

  /**
   * A whole-bitmap operation whose every operand is a constant is judged
   * here, at compile time, at the bitmap's width; a static-storage
   * initializer is written as its value, since C takes neither a const
   * object nor a call there. `value` is the value placed, or an arm of the
   * conditional placed: an arm's `1 + 2` is as much a call as the whole
   * value's would be.
   */
  private recordFolded(value: TExpression, bits: bigint): void {
    if (this.wholeBitmap.operations.has(value)) this.folded.set(value, bits);
  }

  /**
   * A value placed whose enum-typed fields' bits the fold does not know. A
   * conditional is placed once and judged arm by arm, so its arms share the
   * entry, which names the operands of both.
   */
  private recordUnknown(
    placed: TExpression,
    bitmap: string,
    unknownOperands: readonly TExpression[],
  ): void {
    const other = this.unknown.get(placed);
    this.unknown.set(placed, {
      bitmap,
      unknownOperands: [...(other?.unknownOperands ?? []), ...unknownOperands],
    });
  }

  /**
   * E0428 (#2583): a value flowing into a whole bitmap is judged field by
   * field, so it is rejected where a field typed by an enum would hold no
   * member of it whatever the bitmap held: the field's bits are known at
   * compile time, and a clamp is for a value known only at run time
   * (ADR-034). A bitmap's own value is judged by the writes that made it. A
   * value known only at run time is clamped into each field's enum.
   */
  private checkWholeBitmap(
    bitmap: string,
    value: TExpression,
    placed: TExpression,
  ): void {
    if (value.kind === "missing" || this.isWrittenByProgram(bitmap, value)) {
      return;
    }
    // A bitmap with no enum-typed field has no field to judge: its value is
    // only folded, for a static-storage initializer
    const judged = this.enumFieldsOf(bitmap).length > 0;
    if (judged && this.isNegativeOperand(value, value.span, "written to")) {
      return;
    }
    const unknownOperands: TExpression[] = [];
    const bits = this.knownBitsOf(bitmap, value, unknownOperands);
    const known =
      bits !== null && bits.known === KnownBits.full(this.widthOf(bitmap));
    // The fold's verdict alone decides: a value whose enum-typed fields'
    // bits it does not know is clamped, so a write is judged or clamped,
    // never neither. Its other bits are stored as they are.
    if (!this.knowsEnumFields(bitmap, bits)) {
      this.checkRunTimeWrite(bitmap, placed);
      if (judged) this.recordUnknown(placed, bitmap, unknownOperands);
    }
    if (bits === null) return;
    if (known) this.recordFolded(value, bits.value);
    if (!judged) return;
    if (known) {
      this.checkFixedFields(
        bitmap,
        bits,
        value.span,
        `Cannot write ${bits.value} to the whole bitmap`,
        false,
      );
      return;
    }
    this.checkFixedFields(
      bitmap,
      bits,
      value.span,
      `Cannot write the result of '${EnumTypeSafetyCheck.operatorOf(value)}' to the whole bitmap`,
      true,
    );
  }

  /**
   * E0428 (ADR-034): each enum-typed field whose every bit `bits` knows,
   * judged as a value of its enum. `fixed` when the rest of the bitmap is
   * not known, so the field holds those bits whatever the bitmap held.
   */
  private checkFixedFields(
    bitmap: string,
    bits: IKnownBits,
    span: IEnumTypeSafetyError["span"],
    action: string,
    fixed: boolean,
  ): void {
    for (const typed of this.enumFieldsOf(bitmap)) {
      const field = typed.field;
      const held = KnownBits.fieldOf(bits, field.offset, field.width);
      if (held === null || typed.members.includes(held)) continue;
      const whatever = fixed ? " whatever it held" : "";
      const declaredAt = BindingSite.ofCName(typed.enumType, this.context);
      // ADR-034's rule table for this cause of E0428 is occupied from here
      AdrProvenance.record("034", span.line, ENUM_FIELD_CONSTANT, declaredAt);
      this.found.push({
        code: "E0428",
        span,
        declaredAt,
        message: `${action}: field '${typed.name}' would hold ${held}${whatever}, which is no member of the enum '${typed.enumType}'`,
        helpText: fixed ? FIXED_HELP : WHOLE_HELP,
      });
    }
  }

  /**
   * Whether the fold knows every bit of each enum-typed field of the bitmap:
   * a value it knows there is judged, not clamped, and a static-storage
   * initializer of one is written as its expression, unless it does
   * arithmetic over a header value cnx cannot read (ADR-044)
   */
  private knowsEnumFields(bitmap: string, bits: IKnownBits | null): boolean {
    const fields = this.enumFieldsOf(bitmap).reduce(
      (mask, typed) =>
        mask |
        (KnownBits.full(typed.field.width) << BigInt(typed.field.offset)),
      0n,
    );
    return bits !== null && (bits.known & fields) === fields;
  }

  /** Each field of the bitmap typed by a cnx enum, with its enum's member values */
  private enumFieldsOf(bitmap: string): {
    name: string;
    field: IBitmapFieldLayout;
    enumType: string;
    members: number[];
  }[] {
    const symbols = this.context.symbols;
    return [...(symbols.bitmapFields.get(bitmap) ?? [])].flatMap(
      ([name, field]) => {
        const enumType = field.enumType ?? null;
        const members =
          enumType === null ? undefined : symbols.enumMembers.get(enumType);
        return enumType === null || members === undefined
          ? []
          : [{ name, field, enumType, members: [...members.values()] }];
      },
    );
  }

  /** The bitmap's width in bits, which a value's known bits are folded at */
  private widthOf(bitmap: string): number {
    const width = this.context.symbols.bitmapBitWidth.get(bitmap);
    invariant(width !== undefined, `1.3 collected bitmap '${bitmap}'`);
    return width;
  }

  /**
   * A value the program wrote, of the bitmap's own type, read whole: a name,
   * a member, an element or a call. Its fields were judged or clamped by the
   * writes that made it, so it is not clamped again. Any other value is new
   * to the program and is clamped (derived from the owner's ruling on
   * #2583: a non-member known only at run time is clamped to the nearest
   * member):
   * - an operator's result (`~s`, `s + 1`);
   * - a register member, `ro` or `rw`, whose bits the device writes;
   * - a header's variable or a C function's result, which the typer gives no
   *   bitmap type, so the type test below already leaves it out.
   */
  private isWrittenByProgram(bitmap: string, value: TExpression): boolean {
    if (value.kind !== "identifier" && value.kind !== "postfix") return false;
    if (OperandTyper.typeOf(value, this.context)?.bitmapTypeName !== bitmap) {
      return false;
    }
    return OperandTyper.chainOf(value, this.context).steps.every(
      (step) => step.registerMember === null,
    );
  }

  /**
   * A value known only at run time written to a whole bitmap is clamped into
   * each enum-typed field's enum, to its nearest member (ADR-034), at the
   * value it is placed as: a ternary is clamped whole. An argument is
   * recorded apart: C passes a bitmap parameter by pointer, which #2622
   * decides, so 2.2 clamps an argument in C++ only.
   */
  private checkRunTimeWrite(bitmap: string, placed: TExpression): void {
    const argument = this.positions.sites.get(placed)?.site.kind === "argument";
    (argument ? this.clampedArguments : this.clamped).set(placed, bitmap);
  }

  /**
   * A compound operator on a whole bitmap writes a value known only at run
   * time into each field, so 2.2 clamps its result into each enum-typed
   * field's enum (ADR-034): every arithmetic and bitwise operator a whole
   * bitmap takes, as its plain form written whole is. An operation whose
   * result fixes every bit of an enum-typed field is judged by the same
   * fold as a value written whole, with the bitmap's own bits unknown.
   */
  private checkCompoundOnBitmap(site: IAssignmentSyntax): void {
    const bitmap = this.wholeBitmap.compounds.get(site);
    const operator = WholeBitmapOperation.ofCompound(site.operator);
    if (bitmap === undefined || operator === null) return;
    this.clampedCompounds.set(site, bitmap);
    if (this.enumFieldsOf(bitmap).length === 0) return;
    const how = `used with '${site.operator}' on`;
    if (operator === "|" && this.isNegativeOperand(site.value, null, how)) {
      return;
    }
    const operand = this.knownBitsOf(bitmap, site.value);
    if (operand === null) return;
    this.checkFixedFields(
      bitmap,
      KnownBits.combine(
        operator,
        KnownBits.unknown(true),
        operand,
        this.widthOf(bitmap),
        this.computedAt(site),
      ),
      site.value.span,
      `Cannot use '${site.operator}' on the whole bitmap`,
      true,
    );
  }

  /**
   * The bits of `value` known at compile time, at the bitmap's width,
   * unsigned (ADR-034): folded through parentheses and every whole-bitmap
   * operation of this bitmap, each at its width, a constant's every bit
   * known and any other value's none. Each operand the fold knows nothing
   * of -- one that is no whole-bitmap operation of the bitmap and no
   * constant -- is added to `unknown` where the caller gives one, so the one
   * walk names them. Null when the value is an error already: a negative
   * constant operand of `|` (E0868), an operation that overflows (E0910).
   */
  private knownBitsOf(
    bitmap: string,
    value: TExpression,
    unknown: TExpression[] | null = null,
  ): IKnownBits | null {
    if (value.kind === "parenthesized") {
      return this.knownBitsOf(bitmap, value.expression, unknown);
    }
    if (this.wholeBitmap.operations.get(value) === bitmap) {
      if (value.kind === "unary") {
        const operand = this.knownBitsOf(bitmap, value.operand, unknown);
        invariant(
          WholeBitmapOperation.isOperationUnary(value.operator),
          "a prefix whole-bitmap operation is one the role table names",
        );
        if (operand === null) return null;
        // `~`'s low bits are the same in any type C computes it in
        return KnownBits.unary(value.operator, operand);
      }
      if (value.kind === "binary") {
        return this.foldLevel(bitmap, value, unknown);
      }
    }
    const constant = this.integerConstantOf(value) ?? this.constantOf(value);
    if (constant !== null) {
      return KnownBits.constant(constant, this.widthOf(bitmap));
    }
    unknown?.push(value);
    return KnownBits.unknown(this.fitsWidth(bitmap, value));
  }

  /**
   * The value of a bitmap const a name reads -- `N`, `this.N`, `Scope.N` --
   * as the fold knows it from the const's initializer; null when it does
   * not know every bit. The name is bound by the walk every constant fold
   * reads (`constantTargetOf`); the evaluator settles no bitmap const, since
   * a whole-bitmap operation is at the bitmap's width, which only this fold
   * computes. An element or a field is read by neither (#2683).
   */
  private constantOf(value: TExpression): bigint | null {
    const name = ConstExprLowering.lower(value);
    if (name.kind !== "name") return null;
    const target = this.context.program.constantTargetOf(
      this.context.sourceFile,
      name,
    );
    if (target === null || target.rest.length > 0) return null;
    const identity = BitmapConstants.identityOf(target.binding);
    const constant =
      identity === null ? undefined : this.constants.get(identity);
    if (constant === undefined || this.folding.has(constant)) return null;
    this.folding.add(constant);
    const bits = this.knownBitsOf(constant.bitmap, constant.initializer);
    this.folding.delete(constant);
    return bits !== null &&
      bits.known === KnownBits.full(this.widthOf(constant.bitmap))
      ? bits.value
      : null;
  }

  /** One level, its operands folded left to right, each through the operator before it */
  private foldLevel(
    bitmap: string,
    level: TBinaryExpression,
    unknown: TExpression[] | null = null,
  ): IKnownBits | null {
    if (
      level.operators[0] === "|" &&
      this.enumFieldsOf(bitmap).length > 0 &&
      level.operands.some((operand) =>
        this.isNegativeOperand(operand, level.span, "used with '|' on"),
      )
    ) {
      return null;
    }
    // Every operand is folded, so `unknown` names each the fold does not
    // know, whatever an earlier one folds to
    const operands = level.operands.map((operand) =>
      this.knownBitsOf(bitmap, operand, unknown),
    );
    let folded = operands[0];
    for (let index = 1; index < operands.length; index++) {
      const bits = operands[index];
      const operator = level.operators[index - 1];
      if (folded === null || bits === null) return null;
      invariant(
        WholeBitmapOperation.isOperationBinary(operator),
        "a level of whole-bitmap operations holds no other operator",
      );
      const computed = this.computedAt(level);
      const width = this.widthOf(bitmap);
      const overflow = KnownBits.overflowOf(
        operator,
        folded,
        bits,
        width,
        computed,
        index - 1,
      );
      // The operation is an error already: no field is judged on its result
      if (overflow !== null) {
        this.overflows(bitmap, level, overflow);
        return null;
      }
      folded = KnownBits.combine(
        operator,
        folded,
        bits,
        width,
        computed,
        index - 1,
      );
    }
    return folded;
  }

  /**
   * E0910 (ADR-044 "Compile time first", owner ruling on #1618): a
   * whole-bitmap operation the fold knows exactly whose result leaves the
   * bitmap's width, once for each operation, however often it is folded
   */
  private overflows(
    bitmap: string,
    level: TBinaryExpression,
    result: bigint,
  ): void {
    if (this.overflowed.has(level)) return;
    this.overflowed.set(level, {
      code: "E0910",
      span: level.span,
      declaredAt: BindingSite.ofOperands(level.operands, this.context),
      message: `Value overflows the bitmap '${bitmap}' at compile time: '${level.written}' is ${result}, outside its ${this.widthOf(bitmap)} bits; ${ConstantDiagnostics.OVERFLOW_CAUSE}`,
      helpText: OVERFLOW_HELP,
    });
  }

  /** The type 2.1 decided a whole-bitmap operation or compound is computed in */
  private computedAt(
    operation: TExpression | IAssignmentSyntax,
  ): IComputedOperation {
    const computed = this.wholeBitmap.computed.get(operation);
    invariant(
      computed !== undefined,
      "2.1 decided the computed type of every whole-bitmap operation",
    );
    return computed;
  }

  /**
   * A value known only at run time fits the bitmap's width when it is a
   * value of the bitmap itself or an unsigned integer no wider: C then
   * holds no bit of it above the width (`IKnownBits.fits`)
   */
  private fitsWidth(bitmap: string, value: TExpression): boolean {
    const typed = OperandTyper.typeOf(value, this.context);
    if (typed === null) return false;
    if (typed.bitmapTypeName !== null) return typed.bitmapTypeName === bitmap;
    const width =
      typed.typeName === null ? undefined : TYPE_WIDTH[typed.typeName];
    return (
      typed.category === "unsigned" &&
      width !== undefined &&
      width <= this.widthOf(bitmap)
    );
  }

  /**
   * E0868, as for a u8: a negative constant has no bits a field of the
   * unsigned bitmap can take, written whole or as a `|` operand. Only a
   * constant written as a number is: `~0xFE` is the bits it sets, folded
   * unsigned, and `1 - 3` is an operation, whose result the fold judges.
   * Reported where `span` says, the operand's own span when null.
   */
  private isNegativeOperand(
    operand: TExpression,
    span: IEnumTypeSafetyError["span"] | null,
    how: string,
  ): boolean {
    // An operation's result is judged by the fold: one that is negative
    // leaves the bitmap's width, which is E0910, as `1 - 3` into a u8 is
    if (WholeBitmapOperation.of(operand) !== null) return false;
    const constant = this.integerConstantOf(
      ExpressionShape.unparenthesized(operand),
    );
    if (constant === null || constant >= 0n) return false;
    // The fold reaches an operand from each value it is part of: one report
    if (this.negative.has(operand)) return true;
    this.negative.add(operand);
    this.found.push({
      code: "E0868",
      span: span ?? operand.span,
      message: `Negative value ${constant} cannot be ${how} the whole bitmap: its fields hold no negative values`,
      helpText: NEGATIVE_HELP,
    });
    return true;
  }

  /** The operator a computed value is the result of, as the source writes it */
  private static operatorOf(value: TExpression): string {
    return (
      WholeBitmapOperation.of(value)?.operator ??
      ExpressionShape.unparenthesized(value).kind
    );
  }

  /**
   * A value's integer, folded by the one evaluator that reads a header's
   * macros too, as E0868 does (`u8 x <- BIG`); null when it does not fold.
   * The evaluator's own `bigint`: a literal past 2^53 is as known as a
   * smaller one.
   */
  private integerConstantOf(value: TExpression): bigint | null {
    const folded = OperandTyper.constantResultOf(value, this.context);
    return folded.kind === "value" && folded.typeName !== "bool"
      ? folded.value
      : null;
  }

  /**
   * How a classified operand is named in a message.
   *
   * #1322 review: this mapping was written twice in this file -- once in the
   * assignment path, once as a local arrow in the comparison path -- so the
   * two messages were free to drift into describing one verdict differently.
   */
  private static describe(
    verdict: ReturnType<EnumValueResolver["classify"]>,
  ): string {
    if (verdict.kind === "enum") return `${verdict.typeName} enum`;
    if (verdict.kind === "integer") return "integer";
    return "non-enum value";
  }

  /**
   * E0428 (ADR-017): a value flowing into `targetType` is a member of it. An
   * integer header macro is the integer it expands to (ADR-024, #2424).
   */
  private checkEnumValue(targetType: string, value: TExpression): void {
    let verdict = this.values.classify(value);
    if (
      verdict.kind === "unresolved" &&
      !EnumValueResolver.isPureMemberPath(value)
    ) {
      if (this.integerConstantOf(value) === null) return;
      verdict = { kind: "integer" };
    }
    if (verdict.kind === "enum" && verdict.typeName === targetType) return;

    this.found.push({
      code: "E0428",
      span: value.span,
      declaredAt: BindingSite.ofCName(targetType, this.context),
      message: `Cannot assign ${EnumTypeSafetyCheck.describe(verdict)} to ${targetType} enum`,
      helpText: ASSIGN_HELP,
    });
  }

  /** Call arguments and struct literal fields, then the comparisons */
  public checkExpression(expr: TExpression): void {
    if (expr.kind === "postfix") {
      for (const op of expr.ops) {
        if (op.kind !== "call") continue;
        for (const argument of op.arguments) this.checkPlaced(argument);
      }
      return;
    }
    if (expr.kind === "structInitializer") {
      for (const field of expr.fields) this.checkPlaced(field.value);
      return;
    }
    this.checkComparison(expr);
  }

  /** `a = b`, `a != b` and the relational operators */
  private checkComparison(expr: TExpression): void {
    if (expr.kind !== "binary") return;
    if (expr.level !== "equality" && expr.level !== "relational") return;

    const left = this.values.classify(expr.operands[0]);
    const right = this.values.classify(expr.operands[1]);
    if (left.kind === "unresolved" || right.kind === "unresolved") return;
    if (left.kind !== "enum" && right.kind !== "enum") return;
    if (
      left.kind === "enum" &&
      right.kind === "enum" &&
      left.typeName === right.typeName
    ) {
      return;
    }

    this.found.push({
      code: "E0434",
      span: expr.operands[1].span,
      declaredAt: BindingSite.ofCName(
        (left.kind === "enum" ? left : right.kind === "enum" ? right : null)
          ?.typeName ?? null,
        this.context,
      ),
      message: `Cannot compare ${EnumTypeSafetyCheck.describe(left)} to ${EnumTypeSafetyCheck.describe(right)}`,
      helpText: COMPARE_HELP,
    });
  }
}

class EnumTypeSafetyAnalyzer {
  private clamped: IClampedBitmapWrites = {
    values: new Map(),
    arguments: new Map(),
    compounds: new Map(),
    folded: new Map(),
  };
  private unknown: ReadonlyMap<TExpression, IUnknownBitmapValue> = new Map();
  private check: EnumTypeSafetyCheck | null = null;

  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /**
   * After `analyze`: each value known only at run time written to a whole
   * bitmap with a field typed by an enum, and each compound assignment to
   * one, with the bitmap's C name, which 2.2 clamps field by field (ADR-034)
   */
  public clampedWrites(): IClampedBitmapWrites {
    return this.clamped;
  }

  /**
   * After `analyze`: each value written whole to a bitmap with an enum-typed
   * field whose field bits the fold does not know, with the operands it
   * knows nothing of. 2.1 rejects one in a static-storage initializer
   * (E0909), which cannot call the clamp.
   */
  public unknownValues(): ReadonlyMap<TExpression, IUnknownBitmapValue> {
    return this.unknown;
  }

  /**
   * After `analyze`: each whole-bitmap divisor C divides by as 0 once
   * reduced to the bitmap's width, for ADR-051's second pass
   */
  public zeroDivisors(): ReadonlySet<TExpression> {
    return this.check?.zeroDivisors() ?? new Set();
  }

  /**
   * After `analyze`: whether a value reads a bitmap const the fold knows is
   * 0, for ADR-035's zero fill, which the constant evaluator cannot answer
   * for a bitmap const
   */
  public isZeroConstant(value: TExpression): boolean {
    return this.check?.isZeroConstant(value) ?? false;
  }

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
    wholeBitmap: IWholeBitmapOperations,
  ): IEnumTypeSafetyError[] {
    const check = new EnumTypeSafetyCheck(
      new EnumValueResolver(this.context),
      this.context,
      positions,
      wholeBitmap,
      BitmapConstants.of(program, positions, this.context),
    );
    for (const { declaration } of program.members) {
      for (const statement of StatementNodes.in(declaration)) {
        if (statement.kind === "return" && statement.value) {
          check.checkPlaced(statement.value);
        }
      }
    }
    ProgramAccesses.checkEverything(program, check);
    check.checkOperations();
    this.clamped = check.clampedWrites();
    this.unknown = check.unknownValues();
    this.check = check;
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default EnumTypeSafetyAnalyzer;
