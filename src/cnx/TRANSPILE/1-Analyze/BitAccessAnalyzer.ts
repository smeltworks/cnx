/**
 * ADR-007 bit indexing: E0856, E0888.
 *
 * #1322. Two throws, both reported as `1:0` after building a position into
 * their own message text (`Error at line N: …`) -- a position carried as prose
 * rather than by the diagnostic.
 *
 * ## E0856: how many subscripts a base allows
 *
 * ADR-036 gives an array one subscript per dimension; ADR-007 gives a
 * bit-indexable scalar one more, for the bit. So `arr[i][b]` is the last legal
 * form for a one-dimensional array and `arr[i][b][x]` indexes a value that is
 * not an array.
 *
 * The limit is `SubscriptDepth`'s, the one codegen's invariant reads too. It
 * covers integer, float, `bool` and `char` bases, bit-fields, a struct whole
 * and an enum whole (#1609): the extra subscript ADR-007 allows is a bit
 * index, and a bit index is a shift and a mask, which neither a struct nor
 * an enum is an operand of -- left unmeasured, 2.3 emitted `((p) & 0x1U)`
 * for `p[0]`, which is not C at all for a struct. A string is a char array
 * with its own rules and a bitmap rejects bracket indexing under E0883. A
 * `bool` and a 1-bit field take no bit index, since each already is one bit
 * (#2354); a `char` takes none, since MISRA forbids a shift on one (ADR-045).
 * A struct field is measured by the field's own declared shape, at
 * whatever depth of the chain it is reached (#1114).
 *
 * ## E0888: a float bit range needs somewhere to put the union
 *
 * Reading `f[start, width]` on a float is lowered to a union copy (MISRA
 * C:2012 Rule 21.15 forbids the pointer cast), and a union copy is a
 * statement. At file scope there is no statement to emit it into. This is the
 * one rule here that is about WHERE the access is written rather than what it
 * is written on.
 *
 * ## E0925: a subscript on a value that IS a pointer
 *
 * #1609. `text[0]` on a `cstring` was read as ADR-007's bit index of a scalar,
 * so 2.1 exited 0 and emitted `((text) & 0x1U)` — C's `&` on a `const char*`
 * fails to compile, and with the parameter fix in the same card it emitted
 * `(*text)` in C++ mode. ADR-046 gives no way to read a C string's characters:
 * the pointer is the value, and ADR-006 forbids the arithmetic that would
 * reach one. This is E0925's own rule — an operand its operator does not take
 * — emitted here because the subscript is lowered to a bit index here
 * (`OperatorOperandAnalyzer` holds the same code for the other operators).
 * Copying the string into a `string<N>` first gives an indexable value, under
 * ADR-045. An opaque handle (ADR-030) is the same shape of value -- a pointer
 * cnx gives no arithmetic to subscript through -- so `port[0]` is this rule's
 * as well, at the same position, and not E0856's depth question.
 *
 * ## E0890: a read-modify-write evaluates its target twice
 *
 * A bit, bit-range or bitmap-field write keeps the other bits, so it reads the
 * target and stores it back: every subscript in the target, and the bit index
 * with it, is evaluated twice. A call or a volatile read there runs twice, and
 * the store can land on a different element than the read. Owner ruling
 * (#1760 review): reject it, as E0702 rejects a call in a condition. A
 * write-1 register member is composed without a read (ADR-004), so it is
 * evaluated once and is not restricted.
 */

import BitFieldText from "../../utils/BitFieldText";
import BindingSite from "../../utils/BindingSite";
import ExpressionShape from "../../utils/ExpressionShape";
import FloatBits from "../../utils/FloatBits";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";
import SubscriptDepth from "../../utils/SubscriptDepth";
import type IOverIndexedRun from "../../utils/types/IOverIndexedRun";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import StatementNodes from "../../utils/StatementNodes";
import FunctionOperand from "../../utils/FunctionOperand";
import OperandTyper from "../../utils/OperandTyper";
import IBitAccessError from "./types/IBitAccessError";
import RegisterAccessMode from "../../utils/RegisterAccessMode";
import BitmapFieldStep from "../../utils/BitmapFieldStep";
import type IAnalysisContext from "./types/IAnalysisContext";
import SourceOrder from "../../utils/SourceOrder";
import ConstantExpression from "./helpers/ConstantExpression";

class BitAccessCheck {
  private readonly found: IBitAccessError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public errors(): IBitAccessError[] {
    return this.found;
  }

  /** Each chain is typed once, here, and every check reads those steps */
  public checkExpression(expr: TExpression, inFunction: boolean): void {
    if (expr.kind !== "postfix") return;
    const steps = OperandTyper.chainOf(expr, this.context).steps;
    this.checkBitBounds(expr, steps);
    this.checkChain(expr, steps, inFunction);
  }

  public checkSite(site: IAssignmentSyntax): void {
    const target = site.target;
    if (target.kind !== "postfix") return;
    const steps = OperandTyper.chainOf(target, this.context).steps;
    this.checkBitBounds(target, steps);
    this.checkChain(target, steps, true);
    this.checkSingleEvaluation(site, target, steps);
  }

  /**
   * ADR-007: a bit, bit-range or bitmap-field write reads its target and
   * stores it back, so a subscript with a side effect would run twice.
   */
  private checkSingleEvaluation(
    site: IAssignmentSyntax,
    target: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
  ): void {
    // A compound on a bit is E0857's: no compound reaches a bit write
    if (site.compound !== null || !this.isReadModifyWrite(steps)) return;
    const indices = target.ops.flatMap((op) =>
      op.kind === "subscript" ? [op.start, op.length] : [],
    );
    for (const index of indices) {
      if (!OperandTyper.hasSideEffect(index, this.context)) continue;
      this.found.push({
        code: "E0890",
        span: index.span,
        declaredAt: BindingSite.ofChain(target, this.context),
        message: `'${index.written}' would be evaluated twice: '${target.written}' is read and then written back`,
        helpText:
          "A bit, bit-range or bitmap-field write keeps the other bits, so it reads its target and stores it back, and every subscript in the target runs twice. Store the index in a variable first (ADR-007).",
      });
    }
  }

  /**
   * The typer's last step, read as the classifier reads it (#1749 review): a
   * bit, a bit range or a bitmap field, on anything but a register member
   * stored without a read (`wo`, `w1s`, `w1c`, `w0c`).
   *
   * The exemption rests on 2.3's direct store naming the offset, the width
   * and the value once each, so each runs once. Two tests hold 2.3 to it
   * (review of #2604): `BitUtils.test.ts` counts each operand in every form
   * of the store, and `DirectStoreEvaluatesOnce.test.ts` runs them on every
   * such mode and counts the calls. A store that names an operand twice must
   * either be fixed or lose its member here.
   */
  private isReadModifyWrite(steps: readonly IChainStep[]): boolean {
    const last = steps.at(-1);
    if (last === undefined) return false;
    const symbols = this.context.symbols;
    const field = BitmapFieldStep.fieldOf(last, symbols.bitmapFields);
    if (!BitmapFieldStep.writesBits(last, field)) return false;
    const member = last.beforeRegisterMember;
    return (
      member === null ||
      !RegisterAccessMode.isStoredWithoutRead(
        symbols.registerMemberAccess.get(member),
      )
    );
  }

  /**
   * The typer types a chain's last `steps.length` operations; the ones before
   * them name its head (`this.` and `global.` consume their first `.name`).
   */
  private checkChain(
    at: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
    inFunction: boolean,
  ): void {
    if (!inFunction) this.checkFloatRangeScope(at, steps);
    this.checkUnsubscriptable(at, steps);
    this.checkDepth(at, steps);
  }

  /**
   * E0925 (ADR-046/ADR-030/ADR-014, ADR-006, #1609): a subscript written on a
   * whole a subscript has nothing to work on -- a `cstring`, an opaque handle
   * or a struct. The step that indexes it is measured against its own rule,
   * not E0856's depth or E0920's width, because the value is not one a
   * subscript applies to at all. 2.3 lowered each to `((x) & 0x1U)`: not C
   * for a pointer or a struct at all.
   */
  private checkUnsubscriptable(
    chain: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
  ): void {
    const first = chain.ops.length - steps.length;
    steps.forEach((step, at) => {
      const op = chain.ops[first + at];
      if (op?.kind !== "subscript") return;
      const written = ExpressionShape.writtenThrough(chain, first + at + 1);
      const words = BitAccessCheck.unsubscriptableWords(step.before, written);
      if (words === null) return;
      this.found.push({
        code: "E0925",
        span: chain.span,
        declaredAt: BindingSite.ofChain(chain, this.context),
        ...words,
      });
    });
  }

  /**
   * E0888: a float bit RANGE read outside a function body. A single bit index
   * is not lowered through a union, so it is not restricted.
   */
  private checkFloatRangeScope(
    chain: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
  ): void {
    const first = chain.ops.length - steps.length;
    const at = steps.findIndex((step) => FloatBits.typeOf(step) !== null);
    if (at === -1) return;
    // The float ranged, not the chain's root (#1099): `r.field`, not `r`
    const range = ExpressionShape.writtenThrough(chain, first + at + 1);
    this.found.push({
      code: "E0888",
      span: chain.span,
      declaredAt: BindingSite.ofChain(chain, this.context),
      message: `Float bits '${range}' cannot be read at file scope`,
      helpText:
        "Reading a float's bits copies it through a union (a pointer cast would break MISRA C:2012 Rule 11.3), and a copy is a statement -- there is none at file scope. Read it inside a function.",
    });
  }

  /**
   * E0920 (ADR-007, #1808): a constant bit index, or a constant bit range's
   * last bit, past the width the typer gives the value it indexes -- its
   * declared type's, or a bitmap field's (#2251: `p.Mode[3]` on a 3-bit field
   * would write the next field). A runtime index is not checked here.
   */
  private checkBitBounds(
    expr: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
  ): void {
    const ops = expr.ops.slice(expr.ops.length - steps.length);
    steps.forEach((step, at) => {
      const op = ops[at];
      if (op?.kind !== "subscript") return;
      if (step.subscript !== "bit_range") return;
      // One width read decides this: a pointer-valued or struct whole has no
      // bitWidth, so the whole E0925 rejects has no width to be past either
      // (measured: removing any extra guard changes no fixture, so this rule
      // does not re-derive the subscript decision)
      const width = step.before?.bitWidth ?? null;
      if (width === null) return;
      const start = ConstantExpression.valueAt(op.start, this.context);
      if (start === null) return;
      const count = ConstantExpression.valueAt(op.length, this.context);
      if (count === null || start + count <= width) return;
      const written = expr.written;
      const what =
        count === 1
          ? `bit ${start}`
          : `bit range [${start}, ${count}] ends at bit ${start + count - 1}`;
      this.found.push({
        code: "E0920",
        span: expr.span,
        declaredAt: BindingSite.ofChain(expr, this.context),
        message: `Bit index out of range in '${written}': ${what}, but the value has ${width} bits (0-${width - 1})`,
        helpText:
          "A bit index counts within the indexed value's own bits: its declared type's, or a bitmap field's (ADR-007, ADR-034). Index a wider value, or a bit that exists.",
      });
    });
  }

  /** E0856, for each run of subscripts that indexes deeper than its value allows */
  private checkDepth(
    chain: TExpressionOf<"postfix">,
    steps: readonly IChainStep[],
  ): void {
    for (const run of SubscriptDepth.overIndexed(chain.ops, steps)) {
      this.found.push({
        code: "E0856",
        span: chain.span,
        declaredAt: BindingSite.ofChain(chain, this.context),
        message: `too many subscripts on '${ExpressionShape.writtenThrough(chain, run.start)}': it is ${BitAccessCheck.shapeOf(run)}, so it allows at most ${run.allowed}`,
        helpText: BitAccessCheck.depthHelp(chain, run),
      });
    }
  }

  /**
   * The value a subscript is written on is a whole a subscript has nothing
   * to work on (ADR-046/ADR-030/ADR-014, #1609): a `cstring`, an opaque
   * handle or a struct. Read at every step that indexes it, so E0925 reports
   * the subscript and neither E0920's width nor E0856's depth measures one
   * these ADRs say cannot exist. An array of any of them is still an array:
   * its element subscript stays ADR-036's.
   */
  private static unsubscriptableKind(
    indexed: IOperandType | null,
  ): "cstring" | "handle" | "struct" | null {
    if (indexed === null || indexed.dimensions.length > 0) return null;
    if (indexed.typeName === "cstring") return "cstring";
    if (indexed.handleTypeName !== null) return "handle";
    return indexed.structTypeName !== null ? "struct" : null;
  }

  /**
   * What to say, per kind: each whole is unsubscriptable for its own reason
   * and is fixed by its own ADR, so one rule carries three wordings rather
   * than three rules
   */
  private static unsubscriptableWords(
    indexed: IOperandType | null,
    written: string,
  ): { readonly message: string; readonly helpText: string } | null {
    const kind = BitAccessCheck.unsubscriptableKind(indexed);
    if (kind === "cstring") {
      return {
        message: `Subscript '${written}' is not valid on a C string: it is the pointer, not its characters`,
        helpText:
          "ADR-046, ADR-006: a cstring is const char*, and cnx has no pointer arithmetic. Copy it into a string<N>, which ADR-045 indexes, and take a substring of that.",
      };
    }
    if (kind === "handle") {
      return {
        message: `Subscript '${written}' is not valid on the opaque handle '${indexed?.handleTypeName ?? ""}': it is a pointer`,
        helpText:
          "ADR-030, ADR-006: an opaque handle is a pointer, and cnx has no pointer arithmetic. Pass it whole to the C functions that take it.",
      };
    }
    if (kind === "struct") {
      return {
        message: `Subscript '${written}' is not valid on the struct '${indexed?.structTypeName ?? ""}': its members are named, not indexed`,
        helpText:
          "ADR-014: a struct is read and written through its named fields, as in 'p.field'. An array of structs is indexed by its own dimension, then the element's field (ADR-036).",
      };
    }
    return null;
  }

  /** A bit-field is described by its declared width, not the type carrying its bits */
  private static shapeOf(run: IOverIndexedRun): string {
    const dimensions = run.indexed.dimensions.length;
    const baseType = run.indexed.typeName ?? "";
    if (run.fieldWidth !== null) return BitFieldText.named(run.fieldWidth);
    if (dimensions === 0) {
      return FunctionOperand.isFunctionTyped(run.indexed)
        ? `a function of type '${baseType}'`
        : `a scalar '${baseType}'`;
    }
    return `a ${dimensions}-dimensional '${baseType}' array`;
  }

  private static depthHelp(
    chain: TExpressionOf<"postfix">,
    run: IOverIndexedRun,
  ): string {
    const dimensions = run.indexed.dimensions.length;
    // A bit range applies to an element, so every dimension stays indexed
    const element = ExpressionShape.writtenThrough(
      chain,
      run.start + dimensions,
    );
    const per = `${dimensions} for the array ${dimensions === 1 ? "dimension" : "dimensions"}`;
    if (run.allowed > dimensions) {
      return `${per} plus one optional bit index (ADR-036/ADR-007). Indexing further indexes a value that is not an array. Did you mean the bit range '${element}[start, width]'?`;
    }
    if (run.fieldWidth === null && run.indexed.category === "character") {
      return `${per} and no bit index: a bit index shifts and masks, which MISRA C:2012 Rule 10.1 forbids on a character. Cast it to an integer type first, as in '((u8)${element})[bit]' (ADR-045).`;
    }
    return `${per} and no bit index: '${element}' is already a single bit (ADR-036/ADR-007).`;
  }
}

class BitAccessAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /**
   * #1991: reads 1.2's syntax, not the parse tree. A target is checked as a
   * site and not again as an expression, and only a function body is inside
   * a function -- a scope's members are at file scope.
   */
  public analyze(program: IProgramSyntax): IBitAccessError[] {
    const check = new BitAccessCheck(this.context);
    const visit = (declaration: TMemberDeclaration): void => {
      const inFunction = declaration.kind === "function";
      const sites = StatementNodes.assignments(declaration);
      const targets = new Set<TExpression>(sites.map((site) => site.target));
      for (const expr of DeclarationParts.of(declaration).flatMap(
        ExpressionNodes.of,
      )) {
        if (!targets.has(expr)) check.checkExpression(expr, inFunction);
      }
      for (const site of sites) check.checkSite(site);
    };
    for (const member of program.members) visit(member.declaration);
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default BitAccessAnalyzer;
