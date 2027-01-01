/**
 * Pass 2.1: every rejection cnx makes about a parsed program.
 *
 * The steps run in the order declared below, and the loop STOPS at the first
 * non-advisory step that finds anything -- so a step's position is a decision
 * about which diagnostic a program with several faults is shown, not a detail.
 * Each entry carries a `label` saying why it sits where it does.
 *
 * 1.2's form errors are not steps here: 1.2 rejects the file and the run stops
 * before 1.4, so no file reaches this table (docs/architecture/README.md, #1991).
 *
 * The header used to say "All 14 analyzers (plus comment validation)", a count
 * carried verbatim from the pre-#1322 path and wrong by a factor of three by
 * the time it moved here. It is deliberately not replaced with a new number:
 * a literal in a comment beside the table it describes is the doc-rot this
 * card exists to remove, and `docs/error-codes.md` plus
 * `docs/architecture/throw-classification.md` carry the counts that ARE
 * gated.
 */

import type IReadCause from "../../types/IReadCause";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IComment from "../../types/IComment";
import CodedErrorText from "../../utils/CodedErrorText";
import CppClassInitializerAnalyzer from "./CppClassInitializerAnalyzer";
import DefineDirectiveAnalyzer from "./DefineDirectiveAnalyzer";
import ParameterNamingAnalyzer from "./ParameterNamingAnalyzer";
import StructFieldAnalyzer from "./StructFieldAnalyzer";
import TypeDeclarationAnalyzer from "./TypeDeclarationAnalyzer";
import InitializationAnalyzer from "./InitializationAnalyzer";
import FunctionCallAnalyzer from "./FunctionCallAnalyzer";
import UndeclaredTypeAnalyzer from "./UndeclaredTypeAnalyzer";
import ValueTypeAnalyzer from "./ValueTypeAnalyzer";
import DeclaredFieldsAnalyzer from "./DeclaredFieldsAnalyzer";
import UndeclaredValueAnalyzer from "./UndeclaredValueAnalyzer";
import NullCheckAnalyzer from "./NullCheckAnalyzer";
import DivisionByZeroAnalyzer from "./DivisionByZeroAnalyzer";
import ArrayIndexTypeAnalyzer from "./ArrayIndexTypeAnalyzer";
import ShiftAnalyzer from "./ShiftAnalyzer";
import OperatorOperandAnalyzer from "./OperatorOperandAnalyzer";
import MixedTypeCategoryAnalyzer from "./MixedTypeCategoryAnalyzer";
import StringComparisonAnalyzer from "./StringComparisonAnalyzer";
import ReturnPathAnalyzer from "./ReturnPathAnalyzer";
import ReturnValueUseAnalyzer from "./ReturnValueUseAnalyzer";
import CompoundAssignmentAnalyzer from "./CompoundAssignmentAnalyzer";
import ConstructorArgumentAnalyzer from "./ConstructorArgumentAnalyzer";
import CriticalSectionAnalyzer from "./CriticalSectionAnalyzer";
import EnumTypeSafetyAnalyzer from "./EnumTypeSafetyAnalyzer";
import ScopeAccessAnalyzer from "./ScopeAccessAnalyzer";
import RegisterInstanceAnalyzer from "./RegisterInstanceAnalyzer";
import RegisterAccessAnalyzer from "./RegisterAccessAnalyzer";
import BitFieldRangeAnalyzer from "./BitFieldRangeAnalyzer";
import BracedBodyAnalyzer from "./BracedBodyAnalyzer";
import RedeclarationAnalyzer from "./RedeclarationAnalyzer";
import BareEnumMemberAnalyzer from "./BareEnumMemberAnalyzer";
import ArrayDeclarationAnalyzer from "./ArrayDeclarationAnalyzer";
import ConstantDimensionAnalyzer from "./ConstantDimensionAnalyzer";
import StaticInitializerAnalyzer from "./StaticInitializerAnalyzer";
import ArrayIndexBoundsAnalyzer from "./ArrayIndexBoundsAnalyzer";
import CallbackAssignmentAnalyzer from "./CallbackAssignmentAnalyzer";
import BitmapAccessAnalyzer from "./BitmapAccessAnalyzer";
import ArgumentCountAnalyzer from "./ArgumentCountAnalyzer";
import AssignmentTargetAnalyzer from "./AssignmentTargetAnalyzer";
import SafeDivisionAnalyzer from "./SafeDivisionAnalyzer";
import CPointerArgumentAnalyzer from "./CPointerArgumentAnalyzer";
import BitAccessAnalyzer from "./BitAccessAnalyzer";
import OverflowModifierAnalyzer from "./OverflowModifierAnalyzer";
import BoundedStoreAnalyzer from "./BoundedStoreAnalyzer";
import BoundedOperationAnalyzer from "./BoundedOperationAnalyzer";
import SizeofAnalyzer from "./SizeofAnalyzer";
import NullSpellingAnalyzer from "./NullSpellingAnalyzer";
import StructLiteralAnalyzer from "./StructLiteralAnalyzer";
import WholeArrayValueAnalyzer from "./WholeArrayValueAnalyzer";
import TypeAssignmentAnalyzer from "./TypeAssignmentAnalyzer";
import ConstAssignmentAnalyzer from "./ConstAssignmentAnalyzer";
import type ISourceSite from "../../types/ISourceSite";
import type ISourceSpan from "../../types/ISourceSpan";
import LoopAnalyzer from "./LoopAnalyzer";
import SliceAssignmentAnalyzer from "./SliceAssignmentAnalyzer";
import ControllingExpressionAnalyzer from "./ControllingExpressionAnalyzer";
import SourceOrder from "../../utils/SourceOrder";
import IntegerConversionAnalyzer from "./IntegerConversionAnalyzer";
import WholeBitmapOperations from "./helpers/WholeBitmapOperations";
import type IFileAnalysis from "./types/IFileAnalysis";
import type IValuePositions from "../../types/IValuePositions";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IWholeBitmapOperations from "../../types/IWholeBitmapOperations";
import type IHeldCPointer from "../../types/IHeldCPointer";
import type TExpression from "../../types/syntax/TExpression";
import HeldCPointer from "./helpers/HeldCPointer";
import LengthPropertyAnalyzer from "./LengthPropertyAnalyzer";
import TypeNameValueAnalyzer from "./TypeNameValueAnalyzer";
import MemberAccessAnalyzer from "./MemberAccessAnalyzer";
import StringDeclarationAnalyzer from "./StringDeclarationAnalyzer";
import SwitchStatementAnalyzer from "./SwitchStatementAnalyzer";
import NestedTernaryAnalyzer from "./NestedTernaryAnalyzer";
import ThisOutsideScopeAnalyzer from "./ThisOutsideScopeAnalyzer";
import CommentExtractor from "./CommentExtractor";
import ITranspileError from "../../types/ITranspileError";
import IncludeDirectiveAnalyzer from "./IncludeDirectiveAnalyzer";
import type IAnalyzerOptions from "./types/IAnalyzerOptions";

/**
 * Generic analyzer error with common fields.
 *
 * Deliberately WIDER than `IBaseAnalysisError`, not a copy of it: `code` is
 * optional and `rule` exists because this must also accept a step whose code is
 * not an `E` number. `helpText` is here for the opposite reason -- it was absent,
 * so every analyzer's suggested fix was silently discarded on the way through
 * (#1306). A field missing from an accepting type drops data without failing.
 */
interface IAnalyzerError {
  span: ISourceSpan;
  message: string;
  code?: string;
  rule?: string;
  helpText?: string;
  severity?: "error" | "warning";
  declaredAt?: ISourceSite;
  aboutItsPosition?: true;
  cause?: IReadCause;
}

/**
 * Convert analyzer errors to ITranspileError format and add to accumulator.
 * Returns true if any errors were added (for early return logic); a warning
 * is reported and stops nothing.
 */
function collectErrors<E extends IAnalyzerError>(
  analyzerErrors: E[],
  target: ITranspileError[],
  formatMessage: (err: E) => string,
): boolean {
  for (const err of analyzerErrors) {
    // #1306: `helpText` was set at 21 analyzer sites and read at none -- it was
    // dropped here, so the "Help" column in docs/error-codes.md documented output
    // that did not exist. Carrying it through moves 92 `.expected.error` files,
    // which is the evidence the advice now reaches a user rather than a cost to
    // route around.
    target.push({
      line: err.span.line,
      column: err.span.column,
      message: formatMessage(err),
      severity: err.severity ?? "error",
      helpText: err.helpText,
      ...(err.declaredAt && { declaredAt: err.declaredAt }),
      ...(err.aboutItsPosition && { aboutItsPosition: true }),
      ...(err.cause && { cause: err.cause }),
    });
  }
  return analyzerErrors.some((err) => err.severity !== "warning");
}

/**
 * One analysis step.
 *
 * #1399 review: the body was fifteen repetitions of
 * `if (collectErrors(x.analyze(tree), errors, fmt)) return errors;`, which is a
 * table written as control flow -- cognitive complexity 16, over the 15 limit,
 * and growing by one with every analyzer added. The ordering constraints were
 * real but survived only as prose between the blocks; as entries they are data
 * that moves with the step.
 */
interface IAnalyzerStepBase {
  /** Why this step sits here, when its position matters. */
  readonly label: string;
  /** When true, findings are reported and later steps still run. */
  readonly advisory?: boolean;
}

/** An error the default `error[CODE]: message` form can spell. */
type TCodedAnalyzerError = IAnalyzerError & { code: string };

/**
 * #1873: a step with no `format` is spelled `error[CODE]:`, so its errors must
 * have a code. With one step type and `code` optional, a step whose errors had
 * none compiled and printed `error[undefined]:`.
 */
interface ICodedAnalyzerStep extends IAnalyzerStepBase {
  readonly run: () => TCodedAnalyzerError[];
  readonly format?: undefined;
}

/** A step whose errors carry no code spells them itself. */
interface IFormattedAnalyzerStep extends IAnalyzerStepBase {
  readonly run: () => IAnalyzerError[];
  readonly format: (err: IAnalyzerError) => string;
}

type TAnalyzerStep = ICodedAnalyzerStep | IFormattedAnalyzerStep;

/**
 * Run all semantic analyzers on a parsed program.
 *
 * @param parsed - 1.2 Parse's comments (MISRA 3.1/3.2) and its syntax
 * @param options - Optional configuration including external struct info
 * @returns Array of errors (empty if all pass)
 */
function runAnalyzers(
  parsed: {
    readonly comments: readonly IComment[];
    readonly program: IProgramSyntax;
  },
  options: IAnalyzerOptions,
): IFileAnalysis {
  const comments = parsed.comments;
  const errors: ITranspileError[] = [];
  const formatWithCode = (e: TCodedAnalyzerError) =>
    CodedErrorText.of(e.code, e.message, e.severity);

  // #1456: the caller's, always. No fallback to shared state -- see the field.
  // #1991, #1754: one walk, shared by every step that types a value by its
  // position, and the evaluations decided after it, each the first time a
  // step asks, and both handed on to 2.2
  const typing = options.typing;
  const positions = (): IValuePositions => typing.positions();
  // Every step types with them
  const context: IAnalysisContext = typing.context;

  // ADR-034: which operations are whole-bitmap operations, decided once from
  // the positions, for the known-bits fold and for 2.2
  let decided: IWholeBitmapOperations | null = null;
  const wholeBitmapOperations = (): IWholeBitmapOperations => {
    decided ??= WholeBitmapOperations.of(parsed.program, positions(), context);
    return decided;
  };

  // #2776 review: the pointer C holds each argument as, decided once from
  // the positions, for E0895 and for 2.2's `&`
  let held: ReadonlyMap<TExpression, IHeldCPointer | null> | null = null;
  const heldCPointers = (): ReadonlyMap<TExpression, IHeldCPointer | null> => {
    held ??= HeldCPointer.ofArguments(positions().sites, context);
    return held;
  };

  // ADR-034 (#2583): its judgment of each value written to a whole bitmap
  // also names the run-time ones 2.2 clamps, handed on with the positions
  const enumTypeSafety = new EnumTypeSafetyAnalyzer(context);
  // #1498: whether every value it judged was typed is asked after the last
  // step, once no step has rejected the file
  const typeAssignments = new TypeAssignmentAnalyzer(context);

  const steps: readonly TAnalyzerStep[] = [
    {
      // #1322: before anything reads a declaration. A file's directives
      // precede every declaration in the grammar, so a bad one is never a
      // consequence of the code below it -- and reporting the code below it
      // first would tell the author to fix the wrong line. Worse for includes
      // specifically: including the wrong file changes which names exist, so
      // every later step would be answering about a program the author did not
      // write.
      label: "#include targets (ADR-010: headers only, .cnx over .h)",
      run: () =>
        new IncludeDirectiveAnalyzer().analyze(
          parsed.program,
          options.includes,
        ),
    },
    {
      label: "#define shape (ADR-037: flag-only defines)",
      run: () => new DefineDirectiveAnalyzer().analyze(parsed.program),
    },
    {
      // #2559: before any step reads a value. Every later step reads both
      // spellings as C's null, so a NULL they reject (an enum value, E0909)
      // would otherwise be reported without naming C_NULL.
      label: "C_NULL spelling (ADR-046, E0949)",
      run: () => new NullSpellingAnalyzer().analyze(parsed.program),
    },
    {
      // #1322: a C++ class initializer that has nowhere to put its
      // assignments. Reads only the run's mode and the symbol table, both
      // settled before this pass.
      label:
        "C++ class initializers (Issue #517: no statement position at file scope)",
      run: () =>
        new CppClassInitializerAnalyzer(context).analyze(
          parsed.program,
          positions().positions,
        ),
    },
    {
      // #1090: a body's braces decide its scope. An unbraced declaration kept
      // its name in scope after the `if` (#1795), so every later step would
      // answer about scoping the author did not write.
      label: "braced bodies (MISRA C:2012 Rule 15.6, E0716)",
      run: () => new BracedBodyAnalyzer().analyze(parsed.program),
    },
    {
      // #2011: before anything binds a name. With two declarations of one
      // name in one scope, every later step would answer about whichever one
      // it happened to find.
      label: "redeclaration in one scope (#2011, E0425)",
      run: () => new RedeclarationAnalyzer(context).analyze(),
    },
    {
      label: "parameter naming (Issue #227: reserved naming patterns)",
      run: () => new ParameterNamingAnalyzer().analyze(parsed.program),
    },
    {
      label: "struct fields (reserved field names like 'length')",
      run: () => new StructFieldAnalyzer().analyze(parsed.program),
    },
    {
      // ADR-051: a compile-time zero divisor is E0800/E0802 wherever it is
      // written, so before the enum values and the array dimensions that
      // would each report it as a value with no size (E0909, #1268 review)
      label: "division by zero (ADR-051: compile-time detection)",
      run: () => new DivisionByZeroAnalyzer(context).analyze(parsed.program),
    },
    {
      // #1531: before anything reads a bitmap's fields or an enum's values.
      // A declaration whose own shape is wrong is the cause; a later step
      // reading it would report a consequence.
      label:
        "declared type shape (ADR-034 bitmap width E0893 and repeated field E0953, ADR-017 enum values E0894, E0909-E0911)",
      run: () => new TypeDeclarationAnalyzer(context).analyze(),
    },
    {
      // Before the declared-field, initialization, call and essential-type
      // analyses: a type that denotes nothing feeds an unknown type into
      // every later question, so the diagnostics after it would name a
      // consequence rather than the cause.
      label: "undefined type references (#1312)",
      run: () => new UndeclaredTypeAnalyzer(context).analyze(parsed.program),
    },
    {
      // ADR-072 ruling 20, #2494: before every rule that judges a value by
      // its range, since such a bit-field has no range to judge it by; and
      // before a struct's declared fields and initialization, so a read or
      // write of one is reported as itself, not as the struct it leaves
      // undefinable (ADR-015)
      label:
        "header bit-fields with no range cnx knows (ADR-034, E0944, E0946)",
      run: () =>
        new BitFieldRangeAnalyzer(context, positions()).analyze(parsed.program),
    },
    {
      // Before any rule reads a field's type, so a name the struct does not
      // declare is reported as itself rather than as an unknown type; and
      // before initialization, so a struct given part of a value is
      // reported where it is given, not where a field it left out is read
      label:
        "a struct's declared fields: one it does not declare (ADR-014, E0963), one a definition leaves out (ADR-015, E0965, E0966)",
      run: () =>
        new DeclaredFieldsAnalyzer(context, positions()).analyze(
          parsed.program,
        ),
    },
    {
      // Before the subscript rule: a target that names an enum member, an
      // enum or a scope is E0981's, and a later rule reporting its subscript
      // would report the consequence instead (#2612). Before initialization
      // too, which reads what each write defines and holds each function
      // named as a value to what its handover needs: a function written is
      // neither
      label:
        "assignment targets that are no variable: a function, an enum or its member, a scope (E0981)",
      run: () => new AssignmentTargetAnalyzer(context).analyze(parsed.program),
    },
    {
      // #1609: such a subscript is typed as the bit or bit range ADR-007 gives
      // a value that is no array, so every later rule that reads it would
      // report a consequence (E0971, E0869, E0857, E0890). Before
      // initialization too: a write through one defines no part of its value,
      // so the read after it would be E0381
      label:
        "a subscript on a C string, an opaque handle, a struct or an enum (ADR-046/030/007/017, E0925)",
      run: () =>
        new OperatorOperandAnalyzer(context).analyzeSubscripts(parsed.program),
    },
    {
      // Before initialization too, which reads what each argument is passed
      // to, in this file's calls and in those of the files it includes
      label: "argument counts (E0982)",
      run: () => new ArgumentCountAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "initialization (Rust-style use-before-init)",
      run: () =>
        new InitializationAnalyzer(context, options.definitions).analyze(
          parsed.program,
        ),
    },
    {
      // After the undefined-type check, so every type it reads denotes one
      label: "types no value has (E0962)",
      run: () => new ValueTypeAnalyzer(context).analyze(parsed.program),
    },
    {
      // After the undefined-type check, so every written type reaching here
      // denotes something the typer can classify, and before any rule reads
      // the modifier an operation follows
      label: "overflow modifiers on non-integer types (ADR-044, E0955)",
      run: () => new OverflowModifierAnalyzer(context).analyze(parsed.program),
    },
    {
      // #2583: after the undefined-type check, so every field type reaching
      // here denotes something, and before anything reads or writes a field
      label: "bitmap field types (ADR-034, E0950/E0951)",
      run: () => new TypeDeclarationAnalyzer(context).analyzeFieldTypes(),
    },
    {
      // After the type check, so a file whose type is undefined reports the
      // type rather than every use of it.
      label: "undefined value references (#1353)",
      run: () => new UndeclaredValueAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "call analysis (ADR-030: define-before-use)",
      run: () => new FunctionCallAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "NULL checks (ADR-046: C library interop)",
      run: () => new NullCheckAnalyzer(context).analyze(parsed.program),
    },
    {
      // #1175: before anything that reads a dimension's size -- a slice's
      // bounds (E0858), a count against it, a value's width -- since one with
      // no size is the cause, and those would report a consequence (#1863
      // review). After E0427 and E0800, which own an undeclared bare name and
      // a divisor that is a compile-time zero.
      label:
        "constant array dimensions (ADR-023 no VLAs, ADR-044, E0909/E0910)",
      run: () => new ConstantDimensionAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "array index type (ADR-054: unsigned indexes only)",
      run: () => new ArrayIndexTypeAnalyzer(context).analyze(parsed.program),
    },
    {
      // A target rule (ADR-007, ADR-035): a compound reads and writes one
      // storage location. 1.2 lowered `t op<- e` to `t <- t op e` (ADR-024),
      // whose operation the operand steps below judge, so a target that is
      // no one location is reported here first, once, and the operation
      // built on it never reaches them
      label:
        "compound assignment needs a whole storage location (ADR-007, E0857)",
      run: () =>
        new CompoundAssignmentAnalyzer(context).analyze(
          parsed.program,
          positions(),
        ),
    },
    {
      label:
        "shift operands and amounts (MISRA C:2012 Rules 10.1 and 12.2, E0805/E0873)",
      run: () =>
        new ShiftAnalyzer(context).analyze(
          parsed.program,
          wholeBitmapOperations(),
          positions(),
        ),
    },
    {
      // Before the Rule 10.4 check, so an operand its operator does not take
      // is reported as "not a number" rather than as a category mismatch with
      // whatever it was combined with: E0925 needs one operand's type, E0810
      // two. Owner ruling (#2347): "whichever one can be detected first in
      // the earliest layer". After the array-index and shift checks, so a
      // file with both a float `%` (E0804) and a signed index (E0850) now
      // reports E0850 first (#1191).
      label:
        "operator operand types (MISRA C:2012 Rule 10.1, E0804/E0807/E0925)",
      run: () =>
        new OperatorOperandAnalyzer(context).analyze(
          parsed.program,
          positions(),
        ),
    },
    {
      label:
        "mixed essential type category (MISRA C:2012 Rule 10.4, ADR-024 / Issue #1091)",
      run: () =>
        new MixedTypeCategoryAnalyzer(context).analyze(
          parsed.program,
          positions(),
        ),
    },
    {
      label: "string compared with a non-string (ADR-045, E0929)",
      run: () => new StringComparisonAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "return paths (ADR-067: non-void must return on all paths)",
      run: () => new ReturnPathAnalyzer().analyze(parsed.program),
    },
    {
      label:
        "return-value use (ADR-070 / MISRA C:2012 Rule 17.7 at source level)",
      run: () => ReturnValueUseAnalyzer.analyze(parsed.program, context),
    },
    // ---------------------------------------------------------------------
    // #1322 relocations: appended as a BLOCK, never inserted among the steps
    // above. The loop breaks at the first non-advisory step that finds
    // anything, so where a step sits decides which diagnostic a file reports
    // when two would fire. Appending is the only placement that CANNOT change
    // what an existing fixture says -- every file that reaches an older
    // analyzer today still reaches it first -- and a fixture that quietly
    // starts reporting a different code is what
    // `diagnostics:manifest:check` calls `code-removed`, which the suite
    // stays green through.
    //
    // Order WITHIN this block is not load-bearing: no fixture triggers two of
    // these rules, so no diagnostic depends on it. A later relocation that
    // needs to preempt a step ABOVE the block states its
    // cause-before-consequence reason at its own entry, as the pairs above do.
    // ---------------------------------------------------------------------
    {
      label: "nested ternary in a condition or branch (ADR-022, E0710)",
      run: () => new NestedTernaryAnalyzer().analyze(parsed.program),
    },
    {
      label: "C++ constructor arguments must be read-only (ADR-071, #375)",
      run: () =>
        new ConstructorArgumentAnalyzer(context).analyze(parsed.program),
    },
    {
      label:
        "`return` inside a critical section, or one the target cannot mask (ADR-050, E0853, E0916)",
      run: () =>
        new CriticalSectionAnalyzer(context.program.target()).analyze(
          parsed.program,
        ),
    },
    {
      label: "`this` outside a scope (ADR-016)",
      run: () => new ThisOutsideScopeAnalyzer().analyze(parsed.program),
    },
    {
      // Before the enum type-safety step: `Color c <- YELLOW` with YELLOW
      // declared by another enum is a bare member in the wrong place, and
      // "did you mean 'Status.YELLOW'" is the useful answer; the type-safety
      // step would call the same line a non-enum value.
      label: "bare enum members (ADR-017, E0424)",
      run: () =>
        new BareEnumMemberAnalyzer(context).analyze(
          parsed.program,
          positions(),
        ),
    },
    {
      // #1498: every value that lands in a place, in any scope, is asked
      // once whether its type fits the place's, in one step with the rules
      // that judge its enum and its integer conversions, so no one of them
      // hides another's errors
      label:
        "a value's type fitting its place: enums, integer conversions, structs, C pointers, functions (ADR-017, ADR-024, ADR-029, E0428/E0434/E0868/E0869/E0910/E0969/E0971/E0978)",
      run: () =>
        [
          ...enumTypeSafety.analyze(
            parsed.program,
            positions(),
            wholeBitmapOperations(),
          ),
          ...new IntegerConversionAnalyzer(context).analyze(
            parsed.program,
            positions(),
          ),
          ...typeAssignments.analyze(parsed.program, positions()),
        ].sort(SourceOrder.bySpan),
    },
    {
      // ADR-051 at a bitmap's width (ADR-034): a whole-bitmap divisor that is
      // 0 once reduced to the width, which the first pass reads at its own
      // value. Before the static-storage step, which would call the quotient
      // unknown (E0909).
      label: "division by zero at a bitmap's width (ADR-051, E0800/E0802)",
      run: () =>
        new DivisionByZeroAnalyzer(
          context,
          enumTypeSafety.zeroDivisors(),
        ).analyze(parsed.program),
    },
    {
      label: "slice assignment (ADR-007, E0858-E0861)",
      run: () => new SliceAssignmentAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "switch statements (ADR-025, E0711-E0714)",
      run: () => new SwitchStatementAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "controlling expressions (ADR-022, MISRA 14.4/13.5, E0701/E0702)",
      run: () =>
        new ControllingExpressionAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "string declarations (ADR-045, E0864-E0865)",
      run: () =>
        new StringDeclarationAnalyzer(context).analyze(
          parsed.program,
          positions(),
        ),
    },
    {
      label: "length properties (ADR-058, E0867)",
      run: () => new LengthPropertyAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "a type named as a value (ADR-058, E0897)",
      run: () => new TypeNameValueAnalyzer(context).analyze(parsed.program),
    },
    {
      // After integer conversions: arithmetic that leaves its type's range
      // is E0910 there first, before it is judged by its operands' bounds
      label: "operations over bounded operands (ADR-044, E0910)",
      run: () => new BoundedOperationAnalyzer(context).analyze(parsed.program),
    },
    {
      // After integer conversions: a value its type cannot hold is E0868
      // there first, by the type's range, before it is judged by the bounds
      label: "stores into a bounded place (ADR-044, E0868)",
      run: () => new BoundedStoreAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "scope access (ADR-016, E0435-E0437)",
      run: () => new ScopeAccessAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "register instances (ADR-072, E0931-E0934)",
      run: () => new RegisterInstanceAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "register access modifiers (ADR-004, E0870-E0872)",
      run: () =>
        new RegisterAccessAnalyzer(context).analyze(
          parsed.program,
          positions(),
          typing.subscriptWidths(),
        ),
    },
    {
      // After controlling expressions: the always-true check assumes E0701
      // already guaranteed a comparison, as it did in codegen.
      label:
        "loops and break/continue (ADR-068/ADR-026, E0703/E0705/E0707/E0715)",
      run: () => new LoopAnalyzer(context).analyze(parsed.program, positions()),
    },
    {
      label:
        "array initializer element counts (ADR-035, E0866); a header typedef array in a for header (ADR-036, E0917)",
      run: () =>
        new ArrayDeclarationAnalyzer(context, (value) =>
          enumTypeSafety.isZeroConstant(value),
        ).analyze(parsed.program, positions()),
    },
    {
      label: "constant array index bounds (ADR-036, E0854)",
      run: () => new ArrayIndexBoundsAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "read-only enforcement (ADR-071, E0900/E0899)",
      run: () => new ConstAssignmentAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "callback rules (ADR-071 E0879, ADR-072 E0940)",
      run: () =>
        new CallbackAssignmentAnalyzer(context).analyze(parsed.program),
    },
    {
      // #1498: the one type-assignment check's verdicts on a whole array's
      // shape and element type are reported here, with the rules for the
      // rest of an array's value, so no one of them hides another's errors
      label: "whole-array values (ADR-014/ADR-035, E0866)",
      run: () =>
        [
          ...new WholeArrayValueAnalyzer(context, (value) =>
            enumTypeSafety.isZeroConstant(value),
          ).analyze(positions()),
          ...typeAssignments.wholeArrayErrors(),
        ].sort(SourceOrder.bySpan),
    },
    {
      label: "struct initializers (ADR-014, E0357/E0358/E0964)",
      run: () =>
        new StructLiteralAnalyzer(context).analyze(parsed.program, positions()),
    },
    {
      label: "bitmap access (ADR-034, E0881-E0883)",
      run: () =>
        new BitmapAccessAnalyzer(context).analyze(parsed.program, positions()),
    },
    {
      label: "safe_div/safe_mod call shape (ADR-051, E0884/E0885)",
      run: () => new SafeDivisionAnalyzer(context).analyze(parsed.program),
    },
    {
      label: "C pointer parameter arguments (#1977, E0895)",
      run: () =>
        new CPointerArgumentAnalyzer(context).analyze(
          parsed.program,
          positions(),
          heldCPointers(),
        ),
    },
    {
      label: "no sizeof (ADR-023, E0603)",
      run: () => new SizeofAnalyzer().analyze(parsed.program),
    },
    {
      label: "bit indexing depth and scope (ADR-007/036, E0856/E0888)",
      run: () => new BitAccessAnalyzer(context).analyze(parsed.program),
    },
    {
      // #1735: after every rule that owns a cause a value can have no value
      // for -- a shift (E0805), a division (E0800), a dimension's own (E0909)
      // -- so a program is told that cause, once
      label: "static-storage initializers (ADR-044, E0909/E0910)",
      run: () =>
        new StaticInitializerAnalyzer(context).analyze(
          parsed.program,
          positions(),
          wholeBitmapOperations(),
          enumTypeSafety.unknownValues(),
        ),
    },
    {
      label: "a member of a value with no members (ADR-057, E0927)",
      run: () => new MemberAccessAnalyzer(context).analyze(parsed.program),
    },
    {
      // Last, and does not halt: comment findings are reported alongside
      // whatever else the file produced.
      label:
        "comment validation (MISRA C:2012 Rules 3.1, 3.2 and E0983 -- ADR-043)",
      run: () => new CommentExtractor(comments).validate(),
      advisory: true,
    },
  ];

  let halted = false;
  for (const step of steps) {
    const found =
      step.format === undefined
        ? collectErrors(step.run(), errors, formatWithCode)
        : collectErrors(step.run(), errors, step.format);
    // `break`, not an early `return`: both exits hand back the same `errors`
    // array, so returning from inside the loop reads as two exits with one
    // value (S3516) when it is really one exit and a stopping condition. What
    // varies is what `errors` CONTAINS, which no return statement expresses.
    if (found && !step.advisory) {
      halted = true;
      break;
    }
  }

  if (!halted) typeAssignments.assertEveryValueTyped();

  return {
    errors,
    typing: halted
      ? null
      : {
          valuePositions: positions(),
          evaluations: typing.evaluations(),
          subscriptWidths: typing.subscriptWidths(),
          wholeBitmapOperations: wholeBitmapOperations(),
          clampedBitmapWrites: enumTypeSafety.clampedWrites(),
          sameTypeValues: typeAssignments.sameTypeValues(),
          heldCPointers: heldCPointers(),
          forwardedFunctions: typeAssignments.forwardedFunctions(),
          pickedOverloads: typeAssignments.pickedOverloads(),
        },
  };
}

export default runAnalyzers;
