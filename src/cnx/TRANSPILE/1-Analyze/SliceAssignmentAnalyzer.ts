/**
 * ADR-007 slice assignment: E0858-E0861, and ADR-044's E0868 for a known
 * source written into a bounded array.
 *
 * #1322. This replaces TWELVE throws in `ArrayHandlers`, every one of which
 * already knew its line and spent it on a message prefix:
 *
 *     throw new Error(`${line}:0 Error: Slice assignment out of bounds: ...`)
 *
 * The `${line}:0` was read back out of the message by `ErrorLocation.parse`, so
 * the diagnostic reached the user with a real line and a hard-coded column 0.
 * That is what makes this tier A: the position is not missing, it is being
 * smuggled through the one channel a throw has. Relocating removes the hack
 * rather than adding a position.
 *
 * ## What 2.1 has to recompute, and why that is not a duplicate decision
 *
 * These checks sit inside the code that EMITS the unrolled copy, and they share
 * its arithmetic: the element stride, the element count, the buffer capacity.
 * Moving the checks means computing those here as well.
 *
 * That is a shared FACT, not a duplicated decision. 2.1 decides "reject"; 2.3
 * decides "emit these writes". What matters is that they cannot disagree
 * silently, so every check relocated here leaves an assertion behind at the
 * emission site: if a slice reaches codegen that this pass would have rejected,
 * it fails loudly as an internal invariant instead of emitting wrong C.
 *
 * ## Compile-time constants in pass 2.1
 *
 * The offset and length must fold at compile time. They fold with the const
 * values visible where they are written, which 1.4 Resolve settles before any
 * pass reads them (`ConstantExpression.valueAt`). A codegen-time map filled
 * during generation saw the PREVIOUS file's consts (#1399); render no longer
 * keeps one (#1664 box 7).
 */

import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../types/syntax/TExpression";
import StatementNodes from "../../utils/StatementNodes";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import OperandTyper from "../../utils/OperandTyper";
import CharacterWrite from "../../utils/CharacterWrite";
import AssignmentTarget from "../../utils/AssignmentTarget";
import ExpressionShape from "../../utils/ExpressionShape";
import type ICharacterSpan from "../../types/ICharacterSpan";
import LiteralUtils from "../../utils/LiteralUtils";
import ISliceAssignmentError from "./types/ISliceAssignmentError";
import BoundedConstant from "./helpers/BoundedConstant";
import ConstantExpression from "./helpers/ConstantExpression";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IOperandType from "../../types/IOperandType";

/** What a slice destination writes, one element at a time. */
interface IDestination {
  readonly elementBytes: number;
  readonly capacity: number;
}

class SliceAssignmentListener {
  private readonly found: ISliceAssignmentError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public errors(): ISliceAssignmentError[] {
    return this.found;
  }

  /** `buf[offset, length] <- value`, in a statement or a `for` header */
  public checkSite(site: IAssignmentSyntax): void {
    if (site.compound !== null) return;
    const span = OperandTyper.characterSpan(site.target, this.context);
    if (span !== null) {
      this.checkSpan(site, span);
      return;
    }
    const target = site.target;
    if (target.kind !== "postfix") return;
    const step = OperandTyper.chainOf(target, this.context).steps.at(-1);
    const op = target.ops.at(-1);
    if (step?.subscript !== "array_slice" || op?.kind !== "subscript") return;
    // What C or C++ indexes, a C pointer for one, has no size cnx can check
    if (step.before === null || OperandTyper.takesCSubscript(step.before)) {
      this.reportUnknownSize(
        ExpressionShape.writtenThrough(target, target.ops.length - 1),
        op.start,
        BindingSite.ofChain(target, this.context),
      );
      return;
    }
    // `this.buf[...]` and `global.buf[...]` name the buffer after the root
    const rooted = target.primary.kind === "root";
    if (target.ops.length !== (rooted ? 2 : 1)) return;
    const subscripts = [op.start, op.length] as const;
    const head = rooted ? target.ops[0] : undefined;
    let name: string | undefined;
    if (head?.kind === "member") name = head.name;
    else if (target.primary.kind === "identifier") name = target.primary.name;
    const declared = OperandTyper.chainOf(target, this.context).steps[0]
      ?.before;
    if (name === undefined || !declared) return;
    if (declared.dimensions.length === 0 && declared.stringCapacity === null) {
      return;
    }
    this.check(site, name, declared, subscripts);
  }

  private check(
    site: IAssignmentSyntax,
    name: string,
    declared: IOperandType,
    subscripts: readonly TExpression[],
  ): void {
    const declaredAt = BindingSite.ofChain(site.target, this.context);
    const destination = this.destinationOf(
      name,
      declared,
      subscripts[0],
      declaredAt,
    );
    if (destination === null) return;

    const offset = this.constantOf(subscripts[0]);
    if (offset === undefined) {
      this.found.push({
        code: "E0859",
        span: subscripts[0].span,
        declaredAt,
        message: `Slice assignment offset must be a compile-time constant for '${name}'`,
        helpText:
          "A runtime offset cannot be bounds-checked at compile time. Use a literal or a read-only binding whose value is known at compile time.",
      });
      return;
    }

    const length = this.constantOf(subscripts[1]);
    if (length === undefined) {
      this.found.push({
        code: "E0859",
        span: subscripts[1].span,
        declaredAt,
        message: `Slice assignment length must be a compile-time constant for '${name}'`,
        helpText:
          "A runtime length cannot be bounds-checked at compile time. Use a literal or a read-only binding whose value is known at compile time.",
      });
      return;
    }

    if (offset < 0) {
      this.found.push({
        code: "E0860",
        span: subscripts[0].span,
        declaredAt,
        message: `Slice assignment offset cannot be negative: ${offset}`,
        helpText:
          "An offset is an element index into the buffer, counted from zero.",
      });
      return;
    }

    if (length <= 0) {
      this.found.push({
        code: "E0860",
        span: subscripts[1].span,
        declaredAt,
        message: `Slice assignment length must be positive: ${length}`,
        helpText:
          "A slice writes at least one byte; a zero-length slice writes nothing and is almost certainly a mistake.",
      });
      return;
    }

    if (length % destination.elementBytes !== 0) {
      this.found.push({
        code: "E0860",
        span: subscripts[1].span,
        declaredAt,
        message: `Slice assignment length (${length}) must be a multiple of the element size (${destination.elementBytes} bytes) for '${name}'`,
        helpText:
          "The length is a BYTE count and the copy writes whole elements, so it has to divide evenly.",
      });
      return;
    }

    const elementCount = length / destination.elementBytes;
    if (offset + elementCount > destination.capacity) {
      this.found.push({
        code: "E0860",
        span: subscripts[0].span,
        declaredAt,
        message: `Slice assignment out of bounds: offset(${offset}) + ${elementCount} element(s) = ${offset + elementCount} exceeds buffer capacity(${destination.capacity}) for '${name}'`,
        helpText:
          "The offset is an element index and the capacity an element count, so the span is compared in elements, not bytes.",
      });
      return;
    }

    this.checkSource(site, name, length, declaredAt);
    this.checkBounds(site, declared, elementCount, destination, declaredAt);
  }

  /**
   * ADR-044 (#2602), "Compile time first": each element a slice writes is
   * one element-wide run of its source's bytes, lowest first, so a source
   * known at compile time writes elements known at compile time, and one
   * outside a bounded array's bounds is E0868
   */
  private checkBounds(
    site: IAssignmentSyntax,
    declared: IOperandType,
    elementCount: number,
    destination: IDestination,
    declaredAt: ISourceSite | undefined,
  ): void {
    const bounds = declared.overflowBounds;
    if (bounds === null) return;
    const folded = OperandTyper.constantResultOf(site.value, this.context);
    if (folded.kind !== "value") return;
    const bits = BigInt(8 * destination.elementBytes);
    const signed = TypeCheckUtils.isSigned(declared.typeName ?? "");
    for (let index = 0n; index < BigInt(elementCount); index++) {
      const run = (folded.value >> (index * bits)) & ((1n << bits) - 1n);
      const element =
        signed && run >= 1n << (bits - 1n) ? run - (1n << bits) : run;
      const error = BoundedConstant.outside(
        site.value,
        element,
        bounds,
        declaredAt,
      );
      if (error !== null) {
        this.found.push(error);
        return;
      }
    }
  }

  /** The destination's element stride and capacity, or null if unestablished. */
  private destinationOf(
    name: string,
    declared: IOperandType,
    at: TExpression,
    declaredAt: ISourceSite | undefined,
  ): IDestination | null {
    if (declared.stringCapacity !== null) {
      // ADR-045: a string<N> holds N characters. Its buffer is `char[N + 1]`,
      // and the byte past them is the terminator, which no write reaches
      return { elementBytes: 1, capacity: declared.stringCapacity };
    }

    if (declared.dimensions.length > 1) {
      this.found.push({
        code: "E0858",
        span: at.span,
        declaredAt,
        message: `Slice assignment is only valid on one-dimensional arrays; '${name}' has ${declared.dimensions.length} dimensions`,
        helpText: `Index the outer dimensions first, e.g. ${name}[index][offset, length].`,
      });
      return null;
    }

    const element = declared.typeName;
    const bits = element === null ? undefined : TYPE_WIDTH[element];
    if (element === null || bits === undefined || element.startsWith("f")) {
      // A float or a type this pass cannot size cannot be written as integer
      // byte chunks -- that needs type punning, which ADR-007 does not do.
      // `bool` is excluded for the same reason even though it has a width.
      if (element !== null && !TYPE_WIDTH[element]) return null;
      this.found.push({
        code: "E0858",
        span: at.span,
        declaredAt,
        message: `Slice assignment is not supported for element type '${element ?? "unknown"}' of '${name}'`,
        helpText:
          "Only integer and string buffers can be sliced; a float or bool element would need type punning.",
      });
      return null;
    }
    if (element === "bool") {
      this.found.push({
        code: "E0858",
        span: at.span,
        declaredAt,
        message: `Slice assignment is not supported for element type 'bool' of '${name}'`,
        helpText: "Only integer and string buffers can be sliced.",
      });
      return null;
    }

    const capacity = declared.dimensions[0];
    if (typeof capacity !== "number" || capacity <= 0) {
      // A dimension this pass cannot fold -- a C macro, or a size that did not
      // settle, which UNRESOLVED_DIMENSION records as 0 (#1175). Reporting a
      // bounds error would mean guessing at the bound.
      this.reportUnknownSize(name, at, declaredAt);
      return null;
    }

    return { elementBytes: bits / 8, capacity };
  }

  private reportUnknownSize(
    name: string,
    at: TExpression,
    declaredAt: ISourceSite | undefined,
  ): void {
    this.found.push({
      code: "E0858",
      span: at.span,
      declaredAt,
      message: `Cannot determine the size of '${name}' at compile time`,
      helpText:
        "A sliced buffer needs a dimension that folds at compile time, so the span can be checked.",
    });
  }

  /**
   * #2385: the characters of a `string<N>` written -- `s[i]` is `s[i, 1]`
   * (owner ruling, 2026-11-05) -- fit the string, and an integer split into
   * them fits as a slice's does. A runtime start is not checked here, as one
   * character's never was (owner ruling, 2026-11-05).
   */
  private checkSpan(site: IAssignmentSyntax, span: ICharacterSpan): void {
    const declaredAt = BindingSite.ofChain(site.target, this.context);
    const name = AssignmentTarget.parts(site.target).identifier ?? "";
    const offset = this.constantOf(span.start);
    if (offset !== undefined && offset < 0) {
      this.found.push({
        code: "E0860",
        span: span.start.span,
        declaredAt,
        message: `Slice assignment offset cannot be negative: ${offset}`,
        helpText:
          "An offset is an element index into the buffer, counted from zero.",
      });
      return;
    }
    // ADR-045: the characters of a string<N> are its first N; the byte
    // past them is the terminator, which no write reaches
    const capacity = span.capacity;
    if (offset !== undefined && offset + span.count > capacity) {
      this.found.push({
        code: "E0860",
        span: span.start.span,
        declaredAt,
        message: `Slice assignment out of bounds: offset(${offset}) + ${span.count} character(s) = ${offset + span.count} exceeds the capacity(${capacity}) of '${name}'`,
        helpText: `A string<${capacity}> holds ${capacity} characters, at 0 to ${capacity - 1} (ADR-045). The byte after them is its terminator, which no write reaches.`,
      });
      return;
    }
    if (
      CharacterWrite.of(site.target, site.value, this.context) === "integer"
    ) {
      this.checkSource(site, name, span.count, declaredAt);
    }
  }

  /** The source value has to fit the slice it is written into. */
  private checkSource(
    site: IAssignmentSyntax,
    name: string,
    length: number,
    declaredAt: ISourceSite | undefined,
  ): void {
    const value = site.value;

    // The same split 2.2's SliceSource plans: a named binding keeps its type
    // even when it folds, so its width is checked below, not its value.
    const typed = OperandTyper.typeOf(value, this.context);
    const literal = LiteralUtils.isContextuallyTyped(
      OperandTyper.directTypeName(typed),
    )
      ? this.constantOf(value)
      : undefined;
    if (literal !== undefined) {
      // ADR-052 types the literal to the slice's byte width, so it has to be
      // representable there either unsigned or as two's complement. Guarding
      // only the unsigned upper bound let a negative literal of any magnitude
      // through, silently truncated (#1085 review).
      const truncated = BigInt(Math.trunc(literal));
      if (
        truncated >= 1n << BigInt(8 * length) ||
        truncated < -(1n << BigInt(8 * length - 1))
      ) {
        this.found.push({
          code: "E0861",
          span: value.span,
          declaredAt,
          message: `Slice assignment literal value (${literal}) does not fit in the ${length}-byte slice for '${name}'`,
          helpText: "Narrow the value, or widen the slice.",
        });
      }
      return;
    }

    // An integer composite's type is the typer's (`CompositeType`); null
    // when it cannot name one (a mixed composite, an unknown-width C integer)
    const sourceType = typed?.typeName ?? null;
    if (sourceType === null) return;

    const bits = TYPE_WIDTH[sourceType];
    if (
      bits === undefined ||
      sourceType.startsWith("f") ||
      sourceType === "bool"
    ) {
      this.found.push({
        code: "E0861",
        span: value.span,
        declaredAt,
        message: `Slice assignment source must be an integer value; the value assigned to '${name}' has type '${sourceType}'`,
        helpText:
          "A slice copies the source's bytes, so the source has to be an integer.",
      });
      return;
    }

    if (length > bits / 8) {
      this.found.push({
        code: "E0861",
        span: value.span,
        declaredAt,
        message: `Slice assignment length (${length} bytes) exceeds the source value width (${bits / 8} bytes) for '${name}'`,
        helpText:
          "Copying more bytes than the source holds would shift past its width, which is undefined behavior.",
      });
    }
  }

  /**
   * A compile-time constant, or undefined.
   *
   * #1322 review: this asked the flat const map, whose bare key every scope
   * declaring that name shares. A slice bound named by a scoped const was
   * measured against whichever scope was derived last. `ConstantExpression`
   * is the one evaluator now, and it asks from where the bound is written.
   */
  private constantOf(expr: TExpression): number | undefined {
    return ConstantExpression.valueAt(expr, this.context) ?? undefined;
  }
}

class SliceAssignmentAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(program: IProgramSyntax): ISliceAssignmentError[] {
    const listener = new SliceAssignmentListener(this.context);
    for (const member of program.members) {
      for (const site of StatementNodes.assignments(member.declaration)) {
        listener.checkSite(site);
      }
    }
    return listener.errors();
  }
}

export default SliceAssignmentAnalyzer;
