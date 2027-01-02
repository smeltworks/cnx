import type IRegisterSymbol from "../../types/symbols/IRegisterSymbol";
import WrittenOperand from "../../utils/WrittenOperand";
import RegisterInstance from "../../utils/RegisterInstance";
import RegisterAddress from "../../utils/RegisterAddress";
import BindingSite from "../../utils/BindingSite";
import SubscriptDepthValidator from "./SubscriptDepthValidator";
import ForwardingFunctionTypes from "./ForwardingFunctionTypes";
import WrittenCTypes from "../../utils/WrittenCTypes";
import HoldingFile from "./HoldingFile";
import ScopeHomePlan from "./ScopeHomePlan";
import UnwrittenIncludes from "./UnwrittenIncludes";
import type TTypeInfo from "../../types/TTypeInfo";
import type TType from "../../types/TType";
import type TCArgumentForm from "./types/TCArgumentForm";
import CArgumentAddress from "./CArgumentAddress";
import type IPlannedArgument from "./types/IPlannedArgument";
import PRIMASK_C_TYPE from "./types/PRIMASK_C_TYPE";
import FloatBits from "../../utils/FloatBits";
import BitUtils from "../../utils/BitUtils";
import type IPlannedBitmapClamp from "./types/IPlannedBitmapClamp";
import type IPlannedBitmapWidth from "./types/IPlannedBitmapWidth";
import type IPlannedBitmapOperation from "./types/IPlannedBitmapOperation";
import type IWholeBitmapOperations from "../../types/IWholeBitmapOperations";
import type IEvaluation from "../../types/IEvaluation";
import BitmapWidthMask from "./BitmapWidthMask";
import type IPlannedFloatBits from "./types/IPlannedFloatBits";
import type IPlannedRegisterAccess from "./types/IPlannedRegisterAccess";
import type TPlannedNarrowing from "./types/TPlannedNarrowing";
import COMPOUND_TO_BINARY from "./types/COMPOUND_TO_BINARY";
import NarrowingCastHelper from "./NarrowingCastHelper";
import TYPE_MAP from "./types/TYPE_MAP";
import CallbackParameterShape from "../../utils/CallbackParameterShape";
import type ICodeGenSymbols from "../../types/ICodeGenSymbols";
import ResolvedTarget from "../../utils/ResolvedTarget";
import SafeDivisionTypes from "./SafeDivisionTypes";
import TParameterInfo from "../../types/TParameterInfo";
import ICodeGeneratorOptions from "../types/ICodeGeneratorOptions";
import TypeValidator from "./TypeValidator";
import EmissionPlan from "./EmissionPlan";
import DeclarationPlan from "./DeclarationPlan";
import TypeSites from "./TypeSites";
import WrittenParts from "./WrittenParts";
import type IProgram from "../../types/IProgram";
import type IUnwrittenSyntax from "./types/IUnwrittenSyntax";
import type IPlannedStaticValue from "./types/IPlannedStaticValue";
import type IStaticValue from "../1-Analyze/types/IStaticValue";
import StaticInitializers from "../1-Analyze/helpers/StaticInitializers";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import CastRequirement from "./CastRequirement";
import type TNegativeMinimum from "./types/TNegativeMinimum";
import LengthProperty from "../../utils/LengthProperty";
import type IChainStep from "../../types/IChainStep";
import type IEnumFieldUse from "../../types/IEnumFieldUse";
import type ILengthName from "../../utils/types/ILengthName";
import type TLengthRule from "../../utils/types/TLengthRule";
import LengthSubject from "../../utils/LengthSubject";
import OperandTyper from "../../utils/OperandTyper";
import WholeBitmapOperation from "../../utils/WholeBitmapOperation";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import CStringArgument from "../../utils/CStringArgument";
import ScanfFormat from "../../utils/ScanfFormat";
import CharacterWrite from "../../utils/CharacterWrite";
import StringValueForm from "../../utils/StringValueForm";
import StringUtils from "../../utils/StringUtils";
import type TStringValueForm from "../../types/TStringValueForm";
import type IPlannedCharacterWrite from "./types/IPlannedCharacterWrite";
import headerCType from "../../utils/headerCType";
import HeaderTypeNames from "./HeaderTypeNames";
import PlanTyping from "./PlanTyping";
import CompositeType from "../../utils/CompositeType";
import ConstantEvaluator from "../../utils/ConstantEvaluator";
import Evaluated from "../../utils/Evaluated";
import type IOperandType from "../../types/IOperandType";
import type TValueBinding from "../../types/TValueBinding";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import type TDeclarationKind from "../../types/TDeclarationKind";
import type IEmissionFacts from "../../types/IEmissionFacts";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import type TStatement from "../../types/syntax/TStatement";
import type IStructDeclarationSyntax from "../../types/syntax/IStructDeclarationSyntax";
import type IParameterSyntax from "../../types/syntax/IParameterSyntax";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type TDeclarationSyntax from "../../types/syntax/TDeclarationSyntax";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TBlockSyntax from "../../types/syntax/TBlockSyntax";
import AssignmentTarget from "../../utils/AssignmentTarget";
import SubscriptWidth from "../../utils/SubscriptWidth";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import cTypeName from "../../utils/cTypeName";
import TypeText from "../../utils/TypeText";
import AnonymousStructName from "../../utils/AnonymousStructName";
import userCType from "../../utils/userCType";
import UnnamedPlaces from "./UnnamedPlaces";
import type IPlannedUnnamedPlace from "./types/IPlannedUnnamedPlace";
import CArrayDimensions from "../../utils/CArrayDimensions";
import ArgumentSites from "../1-Analyze/helpers/ArgumentSites";
import ValuePositions from "../1-Analyze/helpers/ValuePositions";
import HeaderVariable from "../1-Analyze/helpers/HeaderVariable";
import HeldCPointer from "../1-Analyze/helpers/HeldCPointer";
import ExpressionShape from "../../utils/ExpressionShape";
import DeclaredTypeFacts from "../../utils/DeclaredTypeFacts";
import CallParameter from "../../utils/CallParameter";
import ReturnBuffer from "../../utils/ReturnBuffer";
import StringOperand from "../../utils/StringOperand";
import ValidTypeAssignment from "../../utils/ValidTypeAssignment";
import ArrayTypedefShape from "../../utils/ArrayTypedefShape";
import VariableDeclarations from "../../utils/VariableDeclarations";
import MutArgument from "../1-Analyze/helpers/MutArgument";
import CPointerParameter from "../../utils/CPointerParameter";
import BoundDeclaration from "../1-Analyze/helpers/BoundDeclaration";
import StringWriteSites from "../1-Analyze/helpers/StringWriteSites";
import SafeDivision from "../../utils/SafeDivision";
import SafeDivisionName from "../../utils/SafeDivisionName";
import StatementNodes from "../../utils/StatementNodes";
import CppModeHelper from "./CppModeHelper";
import RegisterAccessMode from "../../utils/RegisterAccessMode";
import RegisterMmio from "./RegisterMmio";
import StatementChildren from "../../utils/StatementChildren";
import ExclusiveAccess from "./ExclusiveAccess";
import type TAtomicForm from "../types/TAtomicForm";
import type IPlannedAtomic from "../types/IPlannedAtomic";
import type ITargetDescription from "../../types/ITargetDescription";
import type ISourceSite from "../../types/ISourceSite";
import includeGenerators from "./IncludeGenerator";
import DeclaredTypeInfo from "../../PARSE/3-Declare/DeclaredTypeInfo";
import type IChainBase from "../../types/IChainBase";
import AssignmentClassifier from "./AssignmentClassifier";
import AssignmentOperatorMapper from "./AssignmentOperatorMapper";
import type IPlannedCast from "./types/IPlannedCast";
import ConstExprLowering from "../../utils/ConstExprLowering";
import UNRESOLVED_DIMENSION from "../../types/UNRESOLVED_DIMENSION";
import dimensionEvalOptions from "./dimensionEvalOptions";
import CallArgumentPassing from "./CallArgumentPassing";
import type IArgumentPassing from "./types/IArgumentPassing";
import type TArgumentForm from "./types/TArgumentForm";
import CppMemberHelper from "./CppMemberHelper";
import IPostfixOp from "../../types/IPostfixOp";
import CppConstructorHelper from "../../utils/CppConstructorHelper";
import type ITypingContext from "../../types/ITypingContext";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import ExpressionChildren from "../../utils/ExpressionChildren";
import type TStructInitializerForm from "./types/TStructInitializerForm";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import type TPlannedBitValue from "../../types/TPlannedBitValue";
import type TPlannedLazyTernary from "./types/TPlannedLazyTernary";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import type TCaseLabelSyntax from "../../types/syntax/TCaseLabelSyntax";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type TTemplateArgumentSyntax from "../../types/syntax/TTemplateArgumentSyntax";
import TypeParts from "../../utils/TypeParts";
import type ISourcePosition from "../../utils/types/ISourcePosition";
import TypeGenerationHelper from "./TypeGenerationHelper";
import type IPlannedType from "./types/IPlannedType";
import type IFileTyping from "../../types/IFileTyping";
import type IFunctionForwarding from "../../types/IFunctionForwarding";
import type IValuePositions from "../../types/IValuePositions";
import type IPlannedDeclarationCopy from "./types/IPlannedDeclarationCopy";
import type IValuePosition from "../../types/IValuePosition";
import type IValueSite from "../../types/IValueSite";
import type TValueWindow from "../../types/TValueWindow";
import type TValueSite from "../../types/TValueSite";
import type IPlannedExpectedType from "./types/IPlannedExpectedType";
import type ITypeGenerationDeps from "./types/ITypeGenerationDeps";
import type IFilePlan from "./types/IFilePlan";
import type IPlannedOverflowChain from "./types/IPlannedOverflowChain";
import type IPlannedLinkReduction from "./types/IPlannedLinkReduction";
import OverflowHelper from "./OverflowHelper";
import BoundsNarrowing from "./BoundsNarrowing";
import EntryLocals from "./EntryLocals";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type IPlannedBoundsNarrowing from "./types/IPlannedBoundsNarrowing";
import type IPlannedSafeDivisionCall from "./types/IPlannedSafeDivisionCall";
import type IPlannedSliceSource from "./types/IPlannedSliceSource";
import type IPlannedWholeArrayWrite from "./types/IPlannedWholeArrayWrite";
import SliceSource from "./SliceSource";
import type IPlannedFunctionParameter from "./types/IPlannedFunctionParameter";
import ReservedCnxName from "../../utils/ReservedCnxName";
import invariant from "../../utils/invariant";
import CallExprUtils from "./CallExprUtils";
import FunctionCatalog from "./FunctionCatalog";
import type TPlanInputs from "../types/TPlanInputs";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import BitmapFieldStep from "../../utils/BitmapFieldStep";
import type IBitmapFieldTarget from "../../types/IBitmapFieldTarget";
import type IAtomicAccess from "../../types/IAtomicAccess";
import type IPlannedAtomicLoad from "../../types/IPlannedAtomicLoad";
import type IPlannedForwardingFunction from "../../types/IPlannedForwardingFunction";
import type TAtomicReadSite from "./types/TAtomicReadSite";
import AtomicOwner from "../../utils/AtomicOwner";
import AtomicOperandType from "./AtomicOperandType";
import TypeNameLadder from "../../utils/TypeNameLadder";
import SymbolTypeResolver from "../../utils/TypeResolver";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import SymbolGuards from "../../types/symbols/SymbolGuards";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type TSymbol from "../../types/symbols/TSymbol";
import type ICallbackTypeInfo from "../../types/ICallbackTypeInfo";
import PlannedRequirements from "./PlannedRequirements";
import PrivateConstSpelling from "./PrivateConstSpelling";
import PassedTypeCast from "./PassedTypeCast";
import type IWrittenArgumentForms from "./types/IWrittenArgumentForms";
import WrittenBinding from "../../utils/WrittenBinding";
import ConstantFold from "../../utils/ConstantFold";
import type IConstSpelling from "./types/IConstSpelling";
import FloatBitType from "./FloatBitType";
import ArgumentForm from "./ArgumentForm";
import type TArgumentShape from "./types/TArgumentShape";
import PlanQueries from "./PlanQueries";
import TranspileState from "../TranspileState";
import ParameterInfoPlanner from "./ParameterInfoPlanner";

interface FunctionSignature {
  name: string;
  parameters: Array<{
    name: string;
    baseType: string; // The cnx type (e.g., 'u32', 'f32')
    isConst: boolean;
    isArray: boolean;
  }>;
}

/** ADR-034's matrix rule for a value written whole to a bitmap parameter */
const ARGUMENT_WRITTEN_WHOLE = "argument-written-whole";

/** ADR-024's matrix rule for an argument handed the type it is evaluated at */
const PASSED_TYPE = "passed-type";

const NO_EXPECTED_TYPE: IPlannedExpectedType = {
  type: null,
  suppressBareEnumResolution: false,
};

/** ADR-024: a call starts a destination for its arguments, so none takes this type */
const insideUntypedArgument = (at: IValueSite): boolean =>
  at.outer?.site.kind === "argument" && at.outer.site.hasNoParameter;

/**
 * #1991: 2.2 Plan -- every decision 2.3 Render reads for one file, made
 * before any of it is written. `CodeGenWalker.plan` delegates here, so the
 * plan-render-state and depcruise rules for `2-Plan/` see the planning code.
 */
type TVariableStatement = Extract<TStatement, { kind: "variableDeclaration" }>;
type TNameArgument = Extract<TTemplateArgumentSyntax, { kind: "name" }>;

class FilePlanner {
  private readonly state: TranspileState;
  private readonly queries: PlanQueries;
  private parametersOrNull: ReadonlyMap<string, TParameterInfo> | null = null;

  constructor(state: TranspileState) {
    this.state = state;
    this.queries = new PlanQueries(state);
  }

  /**
   * What 2.2 reads off the options before it plans anything, which the walker
   * installs on TranspileState for the plan and `fileSetup` hands on to 2.3.
   */
  static planInputs(options: ICodeGeneratorOptions): TPlanInputs {
    const symbols = options.symbolInfo;
    return {
      program: options.program,
      symbols,
      sourcePath: options.sourcePath,
      debugMode: options.debugMode,
      cppMode: options.program.cppMode(),
      targetDescription: options.targetDescription,
      includeRewrites: options.includeRewrites,
      includeKinds: options.includeKinds,
    };
  }

  /** 2.3 renders against the parameters 2.2 planned for the file */
  useParameters(parameters: ReadonlyMap<string, TParameterInfo>): void {
    this.parametersOrNull = parameters;
  }

  /**
   * A type context reduced to what the renderer asks of it (#1445).
   *
   * The named branches come from `TypeNameLadder` -- the one ladder --
   * rather than from a second walk here, which is what `TypeGenerationHelper`
   * used to do. `typeBindingDeps` supplies the same two predicates that helper
   * was handed: ADR-057's scope-type test, and this generator's C++-aware
   * `Scope.Type` resolver.
   *
   * An array's alternatives describe its ELEMENT, so the classification is
   * taken from `arrayType()` when there is one. `primitiveName` and `isString`
   * follow the same accessors, and `isArray` is carried because
   * `getRequiredInclude` asks a narrower question than `generate` does -- see
   * its comment.
   */
  cTypeOf(plan: IPlannedType): string {
    return TypeGenerationHelper.generate(plan, this.typeGenerationDeps());
  }

  private typeGenerationDeps(): ITypeGenerationDeps {
    return {
      checkNeedsStructKeyword: (name) =>
        this.state.symbolTable.checkNeedsStructKeyword(name),
      isCrossFileDeclaration: (name) => this.state.isCrossFileDeclaration(name),
      declarationOf: (name) => this.state.declarationOf(name),
      callbackTypedefOf: (cName) => this.queries.getCallbackTypedefName(cName),
    };
  }

  private planType(type: TTypeSyntax, scopePath: string): IPlannedType {
    const element = type.kind === "array" ? type.element : type;
    const deps = this.state.typeBindingDeps();

    const named = TypeNameLadder.classifyNamed(element, scopePath, deps);
    return {
      named,
      isCallback: named !== null && this.state.isCallbackType(named.name),
      isString: element.kind === "string",
      stringTypeText: element.kind === "string" ? element.text : undefined,
      primitiveName: element.kind === "primitive" ? element.text : null,
      isArray: type.kind === "array",
      userTypeLine: element.kind === "user" ? element.span.line : undefined,
      text: type.text,
      writtenName: this.typeNameIn(type, scopePath),
    };
  }

  /**
   * #1668 (C6b): a composite's integer type, as the typer settled it -- the
   * answer 2.1's E0869 reads too -- so the clamp helper's width and the
   * conversion check cannot count a different set of operands
   */
  private compositeClampType(expr: TExpression): string | null {
    return CompositeType.integerNameOf(
      OperandTyper.typeOf(expr, this.state.typingContext()),
    );
  }

  /** ADR-044's behavior for an operation, as 2.1 evaluated it (#1754) */
  private operationBehavior(
    expr: TExpressionOf<"binary" | "unary">,
  ): TOverflowBehavior | null {
    return Evaluated.operation(expr, this.state.typingContext()).overflow;
  }

  static positionOf(expr: TExpression): ISourcePosition {
    return { line: expr.span.line, column: expr.span.column };
  }

  /** What decides an argument's form (#1991), as 2.2 plans it */
  private argumentShape(
    expr: TExpression,
    structInitializers: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
  ): TArgumentShape {
    return {
      getLvalueType: () => this.getLvalueType(expr),
      getMemberAccessArrayStatus: () => this.getMemberAccessArrayStatus(expr),
      isCppMemberConversionRequired: (t) =>
        this.isCppMemberConversionRequired(expr, t),
      isStringSubscriptAccess: () => this.isStringSubscriptAccess(expr),
      isCompoundLiteral: () => {
        const inner = ExpressionShape.unparenthesized(expr);
        return (
          inner.kind === "structInitializer" &&
          structInitializers.get(inner) === "compound"
        );
      },
    };
  }

  /**
   * A bare-name argument as written, and the C name the one binder gives it
   * (#1760 review): the same answer a read and an assignment target take,
   * through `TypeValidator.resolveBareIdentifier`.
   */
  boundArgumentName(expr: TExpression): {
    readonly emitted: string;
    readonly parameter: TParameterInfo | undefined;
  } | null {
    const id = ExpressionShape.simpleIdentifier(expr);
    if (id === null) return null;
    return {
      emitted: this.boundName(id, FilePlanner.positionOf(expr)),
      parameter: this.parameterAt(id, FilePlanner.positionOf(expr)),
    };
  }

  /** The C name a bare identifier at `at` is emitted under (ADR-057) */
  boundName(id: string, at: ISourcePosition): string {
    return (
      TypeValidator.resolveBareIdentifier(
        id,
        at,
        (name: string) => this.queries.isKnownStruct(name),
        this.state,
      ) ?? id
    );
  }

  /** #1668 (C6c): an expression's one type for 2.2, PlanTyping's row */
  directTypeOf(expr: TExpression): string | null {
    return OperandTyper.directTypeName(
      OperandTyper.typeOf(expr, this.state.typingContext()),
    );
  }

  /**
   * The integer type an expression converts from: its one type, or a
   * composite's integer type -- the answer 2.1's E0869 reads
   */
  integerTypeOf(expr: TExpression): string | null {
    return this.directTypeOf(expr) ?? this.compositeClampType(expr);
  }

  typeNameIn(type: TTypeSyntax, scopePath: string): string {
    // #1285: one ladder. This was the largest of seven copies, and the only one
    // that handled `arrayType` by peeking at two of its six element
    // alternatives -- TypeNameLadder recurses into all of them.
    const resolved = TypeNameLadder.resolveWrittenName(
      type,
      scopePath,
      this.state.typeBindingDeps(),
    );
    // #1508: the other half of ADR-010's promise. A cross-file declaration is
    // reached two ways -- it is CALLED, which the postfix generator records, or
    // its TYPE is named, which is this. A global variable cannot call anything
    // at file scope, so without this site the `global variable` contexts would
    // be permanently unoccupiable and would have had to be declared `off` --
    // recording a claim that an included type cannot be used for a global,
    // which is false.
    //
    // Both sites are one mechanism (provenance at the point of resolution), not
    // the two the matrix guidance warns against mixing: neither depends on a
    // diagnostic, and a fixture is credited once per position either way.
    if (resolved !== null && this.state.isCrossFileDeclaration(resolved)) {
      AdrProvenance.record(
        "010",
        type.span.line,
        undefined,
        this.state.declarationOf(resolved),
      );
    }
    return resolved ?? type.text;
  }

  /**
   * A written value's compile-time value, which a bit write folds into its
   * mask (`BitUtils.boolToInt`). None when it reads a local: the fold would
   * leave the local's declaration with no reader, which `-Wunused-variable`
   * rejects (#1791, #2155 review 8). A `volatile` has none either way.
   */
  foldWrittenValue(expr: TExpression): number | undefined {
    const typing = this.state.typingContext();
    const readsLocal = ExpressionNodes.direct(expr).some(
      (node) =>
        (node.kind === "identifier" || node.kind === "postfix") &&
        OperandTyper.typeOf(node, typing)?.binding?.kind === "local",
    );
    return readsLocal ? undefined : this.constantOf(expr);
  }

  /** Try to evaluate a constant expression at compile time */
  tryEvaluateConstant(expr: TExpression): number | undefined {
    // Issue #1127: the shared builder, not a fourth inline copy of the same
    // three lookups. This is the orchestrator entry point that
    // ArrayDimensionUtils uses to emit declaration dimensions, so it is on the
    // hot path for exactly the divergences this work closes.
    return this.constantOf(expr);
  }

  /**
   * Issue #517: Check if a type is a C++ class with a user-defined constructor.
   * C++ classes with user-defined constructors are NOT aggregate types,
   * so designated initializers { .field = value } don't work with them.
   * We check for the existence of a constructor symbol (TypeName::ClassName).
   */
  private _isCppClassWithConstructor(typeName: string): boolean {
    return CppConstructorHelper.hasConstructor(
      typeName,
      this.state.symbolTable,
    );
  }

  /**
   * 2.2 Plan: every decision 2.3 Render reads for this file, made before any
   * of it is written. `render` takes what this returns (#1991).
   */
  plan(program: IProgramSyntax, options: ICodeGeneratorOptions): IFilePlan {
    // ADR-049: 1.4 settled the target; 2.2 reads it off the program

    const parameters = this.planParameterInfos(program);
    this.parametersOrNull = parameters.infos;

    return this.planFile(
      program,
      options,
      this.state.fileTyping(),
      parameters.planned,
    );
  }

  /**
   * #1991: 2.2 decides every written type's plan before 2.3 renders any of
   * the file, so `renderType` reads a decision rather than making one.
   */
  private planTypeSites(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<TTypeSyntax, IPlannedType> {
    const planned = new Map<TTypeSyntax, IPlannedType>();
    for (const { type, scope } of TypeSites.of(program, unwritten)) {
      planned.set(type, this.planType(type, this.state.scopePathOf(scope)));
    }
    return planned;
  }

  /**
   * ADR-045: 2.2 decides, for every `=`/`!=` and `<`/`>`/`<=`/`>=` comparison
   * 2.3 writes, whether it compares strings, so 2.3 writes strcmp from that
   * decision (#1956)
   */
  private planComparisons(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<TExpression, boolean> {
    const planned = new Map<TExpression, boolean>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (
        expression.kind === "binary" &&
        (expression.level === "equality" || expression.level === "relational")
      ) {
        planned.set(
          expression,
          StringOperand.comparesContents(
            expression.operands[0],
            expression.operands[1],
            this.state.typingContext(),
          ),
        );
      }
    }
    return planned;
  }

  /**
   * ADR-024: 2.2 decides, for every cast 2.3 writes, the type it converts
   * from and whether it saturates, before 2.3 renders any of them
   */
  private planCasts(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<
    TExpressionOf<"cast">,
    Pick<IPlannedCast, "operandType" | "clampForm">
  > {
    const typing = this.state.typingContext();
    const planned = new Map<
      TExpressionOf<"cast">,
      Pick<IPlannedCast, "operandType" | "clampForm">
    >();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (expression.kind !== "cast") continue;
      const operand = OperandTyper.typeOf(expression.operand, typing);
      const operandType = PlanTyping.castSourceType(operand);
      planned.set(expression, {
        operandType,
        clampForm: FilePlanner.clampFormOf(
          OperandTyper.hasSideEffect(expression.operand, typing),
          operandType,
          expression.type.text,
        ),
      });
    }
    return planned;
  }

  /**
   * MISRA 10.3: each written `-` literal that is its type's minimum, which 2.3
   * spells as the `<limits.h>` macro. The literal's suffix is the one 2.3
   * drops (8/16/32 bits) or spells `LL` (i64).
   */
  /**
   * ADR-007: a float's bits are read and written through a union, which the
   * float static assert sizes (MISRA 21.15): a range read off a named float,
   * and any bit write to a float
   */
  private planFloatBits(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    cTypes: Set<string>,
  ): {
    readonly reads: ReadonlyMap<TPostfixOpSyntax, IPlannedFloatBits>;
    readonly writes: ReadonlyMap<TExpression, IPlannedFloatBits | null>;
  } {
    const typing = this.state.typingContext();
    const targets = new Set<TExpression>(
      FilePlanner.assignmentSites(program).map((write) => write.target),
    );
    const writes = new Map<TExpression, IPlannedFloatBits | null>();
    for (const target of targets) {
      const last = OperandTyper.chainOf(target, typing).steps.at(-1);
      const floatType = FloatBits.typeOf(last);
      writes.set(target, null);
      if (floatType === null) continue;
      const head = ExpressionShape.headOf(target);
      const shared = FloatBits.sharesShadow(head, head.ops.length - 1);
      writes.set(target, { floatType, shared });
      // The union's integer member (#1927)
      cTypes.add(FloatBitType.of(floatType));
    }
    const reads = new Map<TPostfixOpSyntax, IPlannedFloatBits>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (expression.kind !== "postfix" || targets.has(expression)) continue;
      const head = ExpressionShape.headOf(expression);
      const steps = OperandTyper.chainOf(expression, typing).steps;
      head.ops.forEach((op, i) => {
        const floatType = FloatBits.typeOf(steps[i - head.opsConsumed]);
        if (op.kind !== "subscript" || floatType === null) return;
        // #2057, #1099: the ranged value's type, not the root's, which sent a
        // member's, a field's or an element's bits down the integer path
        reads.set(op, { floatType, shared: FloatBits.sharesShadow(head, i) });
        cTypes.add(FloatBitType.of(floatType));
      });
    }
    return { reads, writes };
  }

  private static planNegativeMinimums(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<TExpressionOf<"unary">, TNegativeMinimum> {
    const planned = new Map<TExpressionOf<"unary">, TNegativeMinimum>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (expression.kind !== "unary" || expression.operator !== "-") continue;
      if (expression.operand.kind !== "literal") continue;
      const text = expression.operand.text;
      if (/^2147483648(?:[uUiI](?:8|16|32))?$/.test(text)) {
        planned.set(expression, "int32_t");
      } else if (/^9223372036854775808(?:[iI]64)?$/.test(text)) {
        planned.set(expression, "int64_t");
      }
    }
    return planned;
  }

  /**
   * ADR-051: the helper each written `safe_div`/`safe_mod` call is written as,
   * keyed by the output variable's type, and the C types it is written with:
   * its integer type and the `bool` error flag it returns (#1108, #1927).
   * ADR-044 (#2602): the call is `out <- n / d` when `d` is not zero, so the
   * helper reduces and narrows its quotient as that store would, through
   * bounds the call passes it.
   */
  private planSafeDivisions(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): ReadonlyMap<TExpression, IPlannedSafeDivisionCall> {
    const state = this.state;
    const typing = state.typingContext();
    const planned = new Map<TExpression, IPlannedSafeDivisionCall>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      const call = SafeDivision.callOf(expression);
      if (call === null) continue;
      // E0884 and E0885 stop a call without a typed output before 2.2 runs.
      // 2.1 evaluated the division (#1754): at the output's type, where its
      // walk lands the numerator (#2722), with ADR-044's behavior over the
      // numerator and divisor (#1790), its default over literals alone (#2409)
      const division = Evaluated.division(expression, typing);
      const cnxType = division.type?.typeName ?? null;
      invariant(cnxType !== null, `${call.name}'s output argument is typed`);
      const behavior = division.overflow;
      invariant(behavior !== null, `${call.name} divides with a behavior`);
      const operation = SafeDivisionName.operationOf(call.name);
      const operator = SafeDivision.operatorOf(call.name);
      const bounded = BoundsNarrowing.ofSafeDivision(
        division,
        operator,
        SafeDivision.operandsOf(call.args),
        cnxType,
        typing,
      );
      // A `wrap` reduction computes the division itself, from the operands
      const inner =
        bounded.reduction?.ofOperands === true
          ? null
          : OverflowHelper.of(
              behavior,
              operator,
              cnxType,
              // One helper body serves every call with its name, so the
              // MIN / -1 guard cannot depend on this call's divisor (#1790)
              null,
              state.debugMode,
            );
      const name = CallExprUtils.generateSafeDivModHelperName(
        call.name,
        cnxType,
        inner,
        bounded.reduction?.narrowing.helper.behavior ?? null,
        bounded.narrowing?.helper.behavior ?? null,
      );
      const helper = SafeDivisionTypes.planned(
        name,
        operation,
        cnxType,
        inner,
        bounded.reduction,
        bounded.narrowing,
      );
      const bounds = [
        bounded.reduction?.narrowing ?? null,
        bounded.narrowing,
      ].filter((narrowing) => narrowing !== null);
      planned.set(expression, { helper, bounds });
      requirements.safeDivision(helper);
      for (const used of [inner, ...bounds.map((each) => each.helper)]) {
        if (used !== null) {
          FilePlanner.useOverflowHelper(used, cTypes, requirements);
        }
      }
      SafeDivisionTypes.cTypesOf(helper).forEach((t) => cTypes.add(t));
    }
    return planned;
  }

  /**
   * ADR-014: how each written struct initializer is written. A C++ class with
   * a constructor takes `{}` and its fields after (#517). A declaration's
   * initializer, outside a ternary arm or a call argument, is a plain
   * designated initializer (#992): a compound literal is not a C99 constant
   * expression and fails at file scope on GCC < 13. So is one outside any
   * function, and in C++ one of an anonymous struct or union, since each
   * `struct { ... }` is its own type there (#882). Any other is a compound
   * literal. A whole array's list is its temporary's declaration initializer
   * (#1782), so its elements are plain too.
   */
  /**
   * #2332: a struct initializer built before its statement -- a C++ class
   * with a constructor, or one with a `string<N>` field copied in -- is built
   * only when the `&&`/`||` operand or `?:` arm holding it runs. Each such
   * operand and ternary is lowered to an `if`: a `bool` holds the chain's
   * value so far, and a ternary's value is a variable of its own type. A
   * `for` update is run again with nothing written before it, so it keeps
   * the hoist it had (#2343); a loop condition cannot hold one, since E0702
   * admits no call there.
   */
  private planLazyOperands(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    builtStructInitializers: ReadonlySet<TExpressionOf<"structInitializer">>,
    stringCopies: {
      readonly fields: ReadonlyMap<TExpression, number>;
      readonly forms: Map<TExpression, TStringValueForm>;
      readonly arguments: ReadonlyMap<TExpression, number>;
    },
    stringWrites: ReadonlyMap<TExpression, number>,
    bufferCalls: ReadonlyMap<TPostfixOpSyntax, TType>,
    expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>,
    cTypes: Set<string>,
  ): {
    readonly operands: ReadonlySet<TExpression>;
    readonly ternaries: ReadonlyMap<
      TExpressionOf<"ternary">,
      TPlannedLazyTernary
    >;
    /** A string ternary's arm other than a call is copied into its buffer */
    readonly copiesString: boolean;
    /** An array ternary's arm other than a call is copied in, element by element */
    readonly copiesArray: boolean;
  } {
    const typing = this.state.typingContext();
    const buildsApart = (expr: TExpression): boolean =>
      ExpressionNodes.direct(expr).some(
        (node) =>
          (node.kind === "structInitializer" &&
            builtStructInitializers.has(node)) ||
          stringCopies.arguments.has(node) ||
          ExpressionShape.headOf(node).ops.some((op) => bufferCalls.has(op)) ||
          (node.kind === "ternary" &&
            this.builtStringTernary(node, stringWrites, typing) !== null),
      );
    const retested = new Set(
      FilePlanner.forUpdates(program).flatMap((head) =>
        ExpressionNodes.direct(head),
      ),
    );
    const operands = new Set<TExpression>();
    const ternaries = new Map<TExpressionOf<"ternary">, TPlannedLazyTernary>();
    let copiesString = false;
    let copiesArray = false;
    for (const expr of FilePlanner.writtenExpressions(program, unwritten)) {
      if (retested.has(expr)) continue;
      if (
        expr.kind === "binary" &&
        (expr.level === "and" || expr.level === "or")
      ) {
        for (const operand of expr.operands.slice(1)) {
          if (buildsApart(operand)) operands.add(operand);
        }
      }
      if (expr.kind !== "ternary") continue;
      const built = this.builtStringTernary(expr, stringWrites, typing);
      if (built !== null) {
        for (const arm of [expr.whenTrue, expr.whenFalse]) {
          stringCopies.forms.set(arm, StringValueForm.of(arm, typing));
        }
        ternaries.set(expr, built);
        copiesString = true;
        continue;
      }
      if (buildsApart(expr.whenTrue) || buildsApart(expr.whenFalse)) {
        const buffer = this.bufferTernary(expr, bufferCalls);
        if (buffer !== null) {
          ternaries.set(expr, buffer);
          const copiesArm = [expr.whenTrue, expr.whenFalse].some(
            (arm) => !FilePlanner.fillsInPlace(arm, buffer.calls),
          );
          copiesString ||= buffer.type.kind === "string" && copiesArm;
          copiesArray ||= buffer.type.kind === "array" && copiesArm;
          continue;
        }
        const typeName = this.lazyTernaryType(expr, expectedTypes);
        const cType = TypeGenerationHelper.generateByName(
          typeName,
          this.typeGenerationDeps(),
        );
        cTypes.add(cType);
        ternaries.set(expr, { kind: "value", typeName, cType });
      }
    }
    if (operands.size > 0) cTypes.add("bool");
    if (copiesString) cTypes.add("uint32_t");
    return { operands, ternaries, copiesString, copiesArray };
  }

  /**
   * #1209: a ternary whose arm is a whole call filling a buffer holds a
   * `string<N>` or an array: one buffer, wide enough for either arm
   */
  private bufferTernary(
    expr: TExpressionOf<"ternary">,
    bufferCalls: ReadonlyMap<TPostfixOpSyntax, TType>,
  ): Extract<TPlannedLazyTernary, { kind: "buffer" }> | null {
    const arms = [expr.whenTrue, expr.whenFalse];
    const calls = new Set<TPostfixOpSyntax>();
    let type: TType | null = null;
    for (const arm of arms) {
      const call = ExpressionShape.postfixView(arm)?.ops.at(-1);
      const returned = call === undefined ? undefined : bufferCalls.get(call);
      if (call === undefined || returned === undefined) continue;
      calls.add(call);
      type ??= returned;
    }
    if (type === null) return null;
    if (type.kind === "string") {
      const typing = this.state.typingContext();
      const capacity = Math.max(
        ...arms.map(
          (arm) => OperandTyper.typeOf(arm, typing)?.stringCapacity ?? 0,
        ),
      );
      type = { ...type, capacity: Math.max(type.capacity, capacity) };
    }
    return { kind: "buffer", type, calls };
  }

  /**
   * #2263: a ternary written whole into a `string<N>` with an arm that is a
   * concatenation or a substring fills one buffer of the write's capacity,
   * as #1209's call arms do: the built arm is built into it from its parts,
   * the other copied in. As one C expression, neither arm is a string.
   */
  private builtStringTernary(
    expr: TExpressionOf<"ternary">,
    stringWrites: ReadonlyMap<TExpression, number>,
    typing: ITypingContext,
  ): Extract<TPlannedLazyTernary, { kind: "buffer" }> | null {
    const capacity = stringWrites.get(expr);
    if (capacity === undefined || !StringValueForm.isBuilt(expr, typing)) {
      return null;
    }
    return {
      kind: "buffer",
      type: { kind: "string", capacity },
      calls: new Set(),
    };
  }

  /**
   * The capacity of each value written whole into a `string<N>`, unwrapped
   * of its parentheses: an assignment's, a declaration's initializer, and an
   * argument, field or return (`StringWriteSites`)
   */
  private static stringWriteCapacities(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    stringCopies: {
      readonly copies: ReadonlyMap<IAssignmentSyntax, number>;
    },
  ): ReadonlyMap<TExpression, number> {
    const capacities = new Map<TExpression, number>();
    const add = (value: TExpression, capacity: number): void => {
      capacities.set(StringValueForm.unwrapped(value), capacity);
    };
    for (const [site, capacity] of stringCopies.copies)
      add(site.value, capacity);
    for (const { declaration } of VariableDeclarations.ruled(program)) {
      const type = declaration.type;
      if (declaration.initializer === null || type.kind !== "string") continue;
      if (type.capacity !== null) {
        add(declaration.initializer, Number.parseInt(type.capacity, 10));
      }
    }
    for (const { value, capacity } of StringWriteSites.of(valuePositions)) {
      add(value, capacity);
    }
    return capacities;
  }

  /** #1209: the arm is one of a buffer ternary's calls, filling it in place */
  static fillsInPlace(
    arm: TExpression,
    calls: ReadonlySet<TPostfixOpSyntax>,
  ): boolean {
    const call = ExpressionShape.postfixView(arm)?.ops.at(-1);
    return call !== undefined && calls.has(call);
  }

  /**
   * MISRA 10.3 (#2348 review): a lowered ternary's arm is assigned to its
   * variable, so an arm with no type of its own to be rendered against is
   * rendered against the variable's -- a bit range beside an `f32` arm is
   * cast to `float`, the conversion C's `?:` made without one
   */
  private static withLoweredArms(
    expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>,
    ternaries: ReadonlyMap<TExpressionOf<"ternary">, TPlannedLazyTernary>,
  ): ReadonlyMap<TExpression, IPlannedExpectedType> {
    const withArms = new Map(expectedTypes);
    for (const [expr, planned] of ternaries) {
      if (planned.kind !== "value") continue;
      for (const arm of [expr.whenTrue, expr.whenFalse]) {
        if ((withArms.get(arm)?.type ?? null) === null) {
          withArms.set(arm, {
            type: planned.typeName,
            suppressBareEnumResolution: false,
          });
        }
      }
    }
    return withArms;
  }

  /**
   * The order C's usual arithmetic conversions take an arm to: any floating
   * type over any integer (a bit range beside an `f32`), then the wider
   */
  private static conversionRank(typeName: string): number {
    const floating = typeName === "f32" || typeName === "f64" ? 128 : 0;
    return floating + (TYPE_WIDTH[typeName] ?? 0);
  }

  /**
   * #2332: the type a lowered ternary's variable holds -- its position's, and
   * where none gives one (a comparison's operand) the typed arm C's
   * conversion of the arms would take both to (#2348 review); an unsuffixed
   * literal arm (the typer's `int`) takes on the other's
   */
  private lazyTernaryType(
    expr: TExpressionOf<"ternary">,
    expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>,
  ): string {
    const typing = this.state.typingContext();
    const typed = [expr.whenTrue, expr.whenFalse]
      .map((arm) => OperandTyper.typeOf(arm, typing)?.typeName ?? null)
      .filter((name): name is string => name !== null && name !== "int");
    const typeName =
      expectedTypes.get(expr)?.type ??
      typed.reduce<string | null>(
        (wider, name) =>
          wider !== null &&
          FilePlanner.conversionRank(name) <= FilePlanner.conversionRank(wider)
            ? wider
            : name,
        null,
      );
    invariant(
      typeName !== null,
      `the ternary on line ${expr.span.line} has a typed arm: one holds a call or a struct initializer, which E0357 types from its position`,
    );
    return typeName;
  }

  /**
   * #1209: each written call to a function returning a `string<N>` or an
   * array -- a function, a scope member, a cross-file one -- which fills a
   * temporary of its return type before its statement and stands for it
   */
  private planBufferCalls(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<TPostfixOpSyntax, TType> {
    const typing = this.state.typingContext();
    const calls = new Map<TPostfixOpSyntax, TType>();
    for (const expr of FilePlanner.writtenExpressions(program, unwritten)) {
      for (const [op, type] of ReturnBuffer.callsOf(expr, typing)) {
        calls.set(op, type);
      }
    }
    return calls;
  }

  /**
   * #1209: the buffer calls a declaration of exactly the return type is
   * initialized by, whole -- `string<16> a <- greet();`. 2.1 made an array
   * declaration's shape and element type its source's (E0866); a string's
   * capacity is the one thing a declaration may widen. ADR-044 (#2602): a
   * result narrowed into the declaration's bounds (`narrowedArrays`) fills a
   * temporary, which is copied into the declaration element by element.
   */
  private static planInPlaceCalls(
    valuePositions: IValuePositions,
    bufferCalls: ReadonlyMap<TPostfixOpSyntax, TType>,
    narrowedArrays: ReadonlyMap<TExpression, unknown>,
  ): ReadonlySet<TPostfixOpSyntax> {
    const calls = new Set<TPostfixOpSyntax>();
    for (const [value, site] of valuePositions.sites) {
      if (site.site.kind !== "declaration" || site.outer !== null) continue;
      if (narrowedArrays.has(value)) continue;
      // A volatile declaration -- an atomic one is volatile too (ADR-049) --
      // is not a buffer parameter's type, so it is filled through a temporary
      // and copied into
      if (site.site.declaration.modifiers.volatile) continue;
      const last = ExpressionShape.postfixView(value)?.ops.at(-1);
      const returnType = last === undefined ? undefined : bufferCalls.get(last);
      if (last === undefined || returnType === undefined) continue;
      const element =
        returnType.kind === "array" ? returnType.elementType : returnType;
      const typeText = ValuePositions.at(
        valuePositions.positions,
        value,
      ).typeText;
      if (
        element.kind === "string" &&
        (typeText === null ||
          TypeCheckUtils.sizedStringCapacity(
            TypeText.withoutDimensions(typeText),
          ) !== element.capacity)
      ) {
        continue;
      }
      calls.add(last);
    }
    return calls;
  }

  /**
   * #1209: each declaration initialized from another array, which C cannot
   * write as an initializer. The declaration is zeroed, then filled by the
   * call that makes the value, in place, or copied into element by element.
   * Whether the declared type is an array is 2.1's settled answer (#2491): a
   * C header's array typedef writes no size and is copied as the array it
   * names. The type its loop counts in is `planElementCopyIndex`'s.
   */
  private planDeclarationCopies(
    valuePositions: IValuePositions,
    inPlaceCalls: ReadonlySet<TPostfixOpSyntax>,
  ): ReadonlyMap<TExpression, IPlannedDeclarationCopy> {
    const typing = this.state.typingContext();
    const planned = new Map<TExpression, IPlannedDeclarationCopy>();
    for (const [value, at] of valuePositions.sites) {
      if (at.site.kind !== "declaration") continue;
      if (at.site.declaration.initializer !== value) continue;
      if (!ExpressionShape.isArrayValue(value)) continue;
      if (!ValuePositions.at(valuePositions.positions, value).isArray) continue;
      const type = OperandTyper.typeOf(value, typing);
      invariant(
        type !== null && type.dimensions.length > 0,
        "2.1 accepted an array initialized only by a list, a string or an array (E0866)",
      );
      const call = ExpressionShape.postfixView(value)?.ops.at(-1);
      const inPlace = call !== undefined && inPlaceCalls.has(call);
      planned.set(value, {
        dimensions: CArrayDimensions.of(type.dimensions, type.stringCapacity),
        inPlace,
      });
    }
    return planned;
  }

  /**
   * #1209: the `uint32_t` every element-by-element copy counts in. 2.3 writes
   * that loop for a whole array's write, a declaration's copy that is not
   * filled in place, a return into the caller's buffer and an array
   * ternary's copied arm. Decided once, from those plans: a `f32[4]` copy
   * writes no other `<stdint.h>` type, so a plan that left it out stopped
   * cnx with an internal error.
   */
  private static planElementCopyIndex(
    copies: {
      readonly wholeArrayWrites: ReadonlyMap<
        IAssignmentSyntax,
        IPlannedWholeArrayWrite
      >;
      readonly declarationCopies: ReadonlyMap<
        TExpression,
        IPlannedDeclarationCopy
      >;
      readonly arrayReturns: ReadonlyMap<TExpression, IPlannedWholeArrayWrite>;
      readonly copiesArray: boolean;
    },
    cTypes: Set<string>,
  ): void {
    const writesLoop =
      copies.wholeArrayWrites.size > 0 ||
      copies.arrayReturns.size > 0 ||
      copies.copiesArray ||
      [...copies.declarationCopies.values()].some((copy) => !copy.inPlace);
    if (writesLoop) cTypes.add("uint32_t");
  }

  /** Every `for` update's expressions: run again each pass, after nothing written before them */
  private static forUpdates(program: IProgramSyntax): TExpression[] {
    return program.members.flatMap(({ declaration }) =>
      StatementNodes.in(declaration).flatMap((statement) =>
        statement.kind === "for" && statement.update !== null
          ? [statement.update.target, statement.update.value]
          : [],
      ),
    );
  }

  /**
   * How each written struct initializer is written, and (#2602) the place
   * each assignment's value of a type C cannot spell is spelled from
   */
  private planStructInitializers(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>,
    wholeArrayValues: ReadonlySet<TExpression>,
    placeAssignedBy: (initializer: TExpression) => IPlannedUnnamedPlace,
  ): {
    readonly forms: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >;
    readonly held: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      IPlannedUnnamedPlace
    >;
  } {
    const { declarationInits, inFunctions } =
      FilePlanner.initializerPositions(program);
    const forms = new Map<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >();
    const held = new Map<
      TExpressionOf<"structInitializer">,
      IPlannedUnnamedPlace
    >();
    const visit = (
      expr: TExpression,
      plain: boolean,
      inFunction: boolean,
      braced: boolean,
    ): void => {
      if (expr.kind === "structInitializer") {
        const typeName = expectedTypes.get(expr)?.type ?? null;
        invariant(
          typeName !== null,
          "a struct initializer takes its type from its position -- E0357 " +
            "rejects this in pass 2.1, before this runs",
        );
        const form = this.structInitializerForm(
          typeName,
          plain,
          inFunction,
          braced,
        );
        forms.set(expr, form);
        // #2602: an assignment's value of a type with no name is spelled
        // from the place it is assigned to
        if (
          AnonymousStructName.is(typeName) &&
          inFunction &&
          !plain &&
          !braced
        ) {
          held.set(expr, placeAssignedBy(expr));
        }
      }
      const opens =
        expr.kind === "structInitializer" || expr.kind === "arrayInitializer";
      for (const [child, childPlain] of FilePlanner.initializerChildren(
        expr,
        plain,
      )) {
        visit(
          child,
          childPlain || wholeArrayValues.has(child),
          inFunction,
          opens,
        );
      }
    };
    for (const { part } of WrittenParts.of(program, unwritten)) {
      if (part.kind !== "expression" || part.constant) continue;
      visit(
        part.expression,
        declarationInits.has(part.expression) ||
          wholeArrayValues.has(part.expression),
        inFunctions.has(part.expression),
        false,
      );
    }
    return { forms, held };
  }

  /**
   * The initializers of declarations, and the expressions written inside a
   * function. A `for` header's declaration is neither plain nor a statement's.
   */
  private static initializerPositions(program: IProgramSyntax): {
    readonly declarationInits: ReadonlySet<TExpression>;
    readonly inFunctions: ReadonlySet<TExpression>;
  } {
    const declarationInits = new Set<TExpression>();
    const inFunctions = new Set<TExpression>();
    for (const { declaration } of program.members) {
      FilePlanner.memberInitializers(declaration).forEach((init) =>
        declarationInits.add(init),
      );
      FilePlanner.functionExpressions(declaration).forEach((expr) =>
        inFunctions.add(expr),
      );
    }
    return { declarationInits, inFunctions };
  }

  /** A declaration's initializer, or its body's declarations' */
  private static memberInitializers(member: TDeclarationSyntax): TExpression[] {
    if (member.kind === "function") {
      return FilePlanner.statementInitializers(member);
    }
    return member.kind === "variableDeclaration" && member.initializer
      ? [member.initializer]
      : [];
  }

  /** Every expression written in a function, or none for anything else */
  private static functionExpressions(
    member: TDeclarationSyntax,
  ): TExpression[] {
    if (member.kind !== "function") return [];
    return DeclarationParts.of(member, new Set(), "written").flatMap((part) =>
      part.kind === "expression" ? [part.expression] : [],
    );
  }

  /** A function's declaration statements' initializers, outside `for` headers */
  private static statementInitializers(
    func: Extract<TDeclarationSyntax, { kind: "function" }>,
  ): TExpression[] {
    const statements = StatementNodes.in(func);
    const forInits = new Set<unknown>(
      statements.flatMap((statement) =>
        statement.kind === "for" && statement.init ? [statement.init] : [],
      ),
    );
    return statements.flatMap((statement) =>
      statement.kind === "variableDeclaration" &&
      statement.initializer &&
      !forInits.has(statement)
        ? [statement.initializer]
        : [],
    );
  }

  /**
   * How a struct initializer of `typeName` is written: through a C++ class's
   * constructor, designated, or as a compound literal. A type with no name
   * (#2602) is never cast to: C++ needs no cast for a designated list, and
   * inside another initializer's braces C takes the type from them.
   */
  private structInitializerForm(
    typeName: string,
    plain: boolean,
    inFunction: boolean,
    braced: boolean,
  ): TStructInitializerForm {
    const cppMode = this.state.cppMode;
    if (cppMode && this._isCppClassWithConstructor(typeName)) return "cppClass";
    const unnamed = AnonymousStructName.is(typeName);
    return plain || !inFunction || (unnamed && (cppMode || braced))
      ? "designated"
      : "compound";
  }

  /**
   * Each child of `expr`, and whether a struct initializer there is still the
   * plain value of a declaration: not in a ternary branch or a call argument
   */
  private static initializerChildren(
    expr: TExpression,
    plain: boolean,
  ): Array<[TExpression, boolean]> {
    if (expr.kind === "ternary") {
      return [
        [expr.condition, plain],
        [expr.whenTrue, false],
        [expr.whenFalse, false],
      ];
    }
    if (expr.kind !== "postfix") {
      return ExpressionChildren.of(expr).map((child) => [child, plain]);
    }
    const children: Array<[TExpression, boolean]> = [[expr.primary, plain]];
    for (const op of expr.ops) {
      if (op.kind === "subscript") {
        children.push([op.start, plain], [op.length, plain]);
      } else if (op.kind === "call") {
        op.arguments.forEach((argument) => children.push([argument, false]));
      }
    }
    return children;
  }

  /**
   * ADR-058: what 2.3's length reads need, by `LengthProperty.rule` -- a
   * string's chars now are strlen, from <string.h>, and a runtime integer
   * length is a helper.
   */
  private planLengths(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    requirements: PlannedRequirements,
  ): void {
    for (const { rule } of this.lengthReads(program, unwritten)) {
      if (rule.kind === "string") requirements.require("string");
      const helper = LengthProperty.helperOf(rule);
      if (helper !== null) requirements.lengthHelper(helper);
    }
  }

  /** Every length 2.3 writes, with the rule it is written by: the typer's step names the property */
  private *lengthReads(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): Generator<{ step: IChainStep; name: ILengthName; rule: TLengthRule }> {
    const typing = this.state.typingContext();
    const isStruct = LengthSubject.structTest(
      (cName) => typing.program.symbolByCName(cName),
      OperandTyper.headerReader(typing),
    );
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (expression.kind !== "postfix") continue;
      for (const step of OperandTyper.chainOf(expression, typing).steps) {
        const name = LengthProperty.parse(step.property ?? "");
        const subject = name && LengthSubject.of(step, isStruct);
        if (name === null || !subject) continue;
        yield { step, name, rule: LengthProperty.rule(name, subject) };
      }
    }
  }

  /** Every expression 2.3 writes, except inside a dimension or enum value, which 1.4 spells */
  private static writtenExpressions(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): TExpression[] {
    return WrittenParts.of(program, unwritten).flatMap(({ part }) =>
      part.kind === "expression" && !part.constant
        ? WrittenParts.nodes(part.expression, unwritten)
        : [],
    );
  }

  /**
   * Issue #282: a private const scalar is inlined at its uses, not declared at
   * file scope. Issue #500 exempts arrays, which cannot be inlined, and #1739
   * one with no value to inline, and a constructor's argument, which C++
   * passes by name (`Counter Lights__counter(Lights__start);`). 2.2 decides
   * it once, before 2.3 renders the scope.
   */
  /**
   * ADR-072 Part 1: the constructor declarations 1.4 bound to a register
   * instance. Each is written as its register's macros, not as a declaration,
   * so its type is never spelled.
   */
  private registerInstances(
    program: IProgramSyntax,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): readonly TDeclarationSyntax[] {
    return program.members.flatMap(({ declaration, scope }) => {
      if (declaration.kind === "register") {
        this.registerLayout(scope, declaration.name, cTypes, requirements);
        return [];
      }
      if (declaration.kind !== "constructorDeclaration") return [];
      const instance = RegisterInstance.atPath(
        (path, name) => this.state.memberOf(path, name),
        RegisterInstance.scopePathOf(this.state.program, scope),
        declaration.name,
      );
      if (instance === null) return [];
      // Its macros spell each member's C type
      this.requireMemberCTypes(instance, cTypes, requirements);
      return [declaration];
    });
  }

  /**
   * ADR-072: a register type a parameter takes is written as a struct, which
   * spells each member's C type and pads its gaps with `uint8_t`
   */
  private registerLayout(
    scope: string | null,
    name: string,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): void {
    const program = this.state.program;
    const type = this.state.memberOf(
      RegisterInstance.scopePathOf(program, scope),
      name,
    );
    if (!RegisterInstance.isType(type) || !type.isParameterLayout) return;
    cTypes.add("uint8_t");
    // Its offsets and widths are asserted with `offsetof`
    requirements.require("stddef");
    requirements.require("register_layout_assert");
    this.requireMemberCTypes(type, cTypes, requirements);
  }

  /** Each member's C type, and the header an `ISR` member's typedef needs */
  private requireMemberCTypes(
    register: IRegisterSymbol,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): void {
    const memberCTypes = this.state.symbols!.registerMemberCTypes;
    for (const member of register.members.values()) {
      const cType = memberCTypes.get(member.fullyQualifiedCName);
      if (cType === undefined) continue;
      cTypes.add(cType);
      const include = TypeGenerationHelper.generatePrimitiveType(cType).include;
      if (include !== null) requirements.require(include);
    }
  }

  /**
   * #2493: each case label naming a local const, spelled as its value: C
   * switches only on an integer constant expression (C11 6.8.4.2p3), which a
   * const object is not
   */
  private planLocalLabels(
    program: IProgramSyntax,
  ): ReadonlyMap<TCaseLabelSyntax, IConstSpelling> {
    const labels = new Map<TCaseLabelSyntax, IConstSpelling>();
    for (const { declaration } of program.members) {
      for (const label of StatementNodes.caseLabels(declaration)) {
        if (label.kind !== "identifier") continue;
        const binding = this.state.bindingAt(
          label.root,
          label.name,
          label.nameSpan,
        );
        if (binding?.kind !== "local") continue;
        const spelling = PrivateConstSpelling.ofValue(
          this.state.typingContext().program,
          binding.declaration.constValue,
          ConstantFold.typeNameOf(binding.declaration.type),
        );
        if (spelling !== null) labels.set(label, spelling);
      }
    }
    return labels;
  }

  /**
   * #1791: each local const no C expression reads, so it is not declared.
   * Every use of it is a dimension, which always folds (ADR-023: no VLAs), a
   * bit-range width that folds, a case label written as its value, or the
   * initializer of another const not declared: a declaration left with no
   * reader is what `-Wunused-variable` rejects, and an unused object is dead
   * code (MISRA C:2012 Rule 2.2). A local with no uses at all keeps its
   * declaration.
   */
  private planUnreadLocals(
    program: IProgramSyntax,
    foldedWidths: ReadonlyMap<TExpression, number>,
    localLabels: ReadonlyMap<TCaseLabelSyntax, IConstSpelling>,
  ): ReadonlySet<TVariableStatement> {
    const unread = new Set<TVariableStatement>();
    for (const { declaration } of program.members) {
      if (declaration.kind !== "function") continue;
      const consts = this.localConsts(declaration);
      // A const read only by one not declared is read by nothing: grow the
      // set until it stops, which it must, as it only grows
      let found = new Set<TVariableStatement>();
      for (;;) {
        const reads = this.localReads(
          declaration,
          { foldedWidths, localLabels },
          found,
        );
        const next = new Set(
          consts
            .filter(({ local }) => reads.get(local) === false)
            .map(({ statement }) => statement),
        );
        if (next.size === found.size) break;
        found = next;
      }
      for (const statement of found) unread.add(statement);
    }
    return unread;
  }

  /** Each const a function body declares, a `for` header's too (`StatementNodes.in` lists it) */
  private localConsts(
    func: Extract<TMemberDeclaration, { kind: "function" }>,
  ): readonly {
    readonly statement: TVariableStatement;
    readonly local: ILocalDeclaration;
  }[] {
    return StatementNodes.in(func).flatMap((statement) => {
      if (statement.kind !== "variableDeclaration") return [];
      const local = this.state.ownLocalDeclaration(statement);
      return local !== undefined &&
        (local.kind === "local" || local.kind === "for") &&
        local.constValue !== null
        ? [{ statement, local }]
        : [];
    });
  }

  /**
   * Each local a function names, and whether a C expression reads it. A
   * mention in an `omitted` declaration's own parts reads nothing, as 2.3
   * writes none of them.
   */
  private localReads(
    func: Extract<TMemberDeclaration, { kind: "function" }>,
    planned: {
      readonly foldedWidths: ReadonlyMap<TExpression, number>;
      readonly localLabels: ReadonlyMap<TCaseLabelSyntax, IConstSpelling>;
    },
    omitted: ReadonlySet<TVariableStatement>,
  ): ReadonlyMap<ILocalDeclaration, boolean> {
    const parts = DeclarationParts.of(func, new Set(), "written");
    const writtenParts = DeclarationParts.of(func, omitted, "written");
    const nodes = parts.flatMap(ExpressionNodes.of);
    const written = new Set(writtenParts.flatMap(ExpressionNodes.of));
    const folded = new Set<TExpression>(
      parts.flatMap((part) =>
        part.kind === "type" || part.constant ? ExpressionNodes.of(part) : [],
      ),
    );
    for (const node of nodes) {
      const foldedHere = [
        ...ExpressionNodes.namedTypes(node).flatMap(ExpressionNodes.of),
        ...(node.kind === "postfix"
          ? node.ops.flatMap((op) =>
              op.kind === "subscript" &&
              op.length !== null &&
              planned.foldedWidths.has(op.length)
                ? ExpressionNodes.direct(op.length)
                : [],
            )
          : []),
      ];
      for (const inner of foldedHere) folded.add(inner);
    }
    const typing = this.state.typingContext();
    const reads = new Map<ILocalDeclaration, boolean>();
    const note = (binding: TValueBinding | null, read: boolean): void => {
      if (binding?.kind !== "local") return;
      reads.set(
        binding.declaration,
        (reads.get(binding.declaration) ?? false) || read,
      );
    };
    for (const node of nodes) {
      if (node.kind !== "identifier") continue;
      note(
        OperandTyper.typeOf(node, typing)?.binding ?? null,
        written.has(node) && !folded.has(node),
      );
    }
    // A `case` label reads its const only when it is not written as its value (#2493)
    for (const label of StatementNodes.caseLabels(func)) {
      if (label.kind !== "identifier") continue;
      note(
        this.state.bindingAt(label.root, label.name, label.nameSpan),
        !planned.localLabels.has(label),
      );
    }
    // A constructor's arguments are written by name (ADR-030)
    for (const statement of StatementNodes.in(func)) {
      if (statement.kind !== "constructorDeclaration") continue;
      for (const argument of statement.arguments) {
        note(this.state.bindingAt(null, argument.name, argument.span), true);
      }
    }
    // A C++ template's name argument is written as it stands (#291)
    for (const argument of FilePlanner.templateNames(writtenParts)) {
      note(this.state.bindingAt(null, argument.name, argument.span), true);
    }
    return reads;
  }

  /** Each name argument of a template written in `parts`, a cast's type's too */
  private static templateNames(
    parts: readonly TSyntaxPart[],
  ): readonly TNameArgument[] {
    return ExpressionNodes.typePartsIn(parts).flatMap((part) =>
      part.kind === "type" ? FilePlanner.templateNamesIn(part.type) : [],
    );
  }

  private static templateNamesIn(type: TTypeSyntax): readonly TNameArgument[] {
    const own =
      type.kind === "template"
        ? type.arguments.flatMap((argument) =>
            argument.kind === "name" ? [argument] : [],
          )
        : [];
    // The types written inside it; a cast in a dimension is reached by
    // `typePartsIn`, which descends through every dimension
    const inner = TypeParts.of(type).flatMap((part) =>
      part.kind === "type" ? FilePlanner.templateNamesIn(part.type) : [],
    );
    return [...own, ...inner];
  }

  private planInlinedConsts(
    program: IProgramSyntax,
    cTypes: Set<string>,
  ): ReadonlySet<TDeclarationSyntax> {
    const inlined = new Set<TDeclarationSyntax>();
    for (const { declaration: scope } of program.declarations) {
      if (scope.kind !== "scope") continue;
      this.planInlinedScopeConsts(scope, cTypes, inlined);
    }
    return inlined;
  }

  /**
   * #1735: each value in a static-storage initializer that 2.3 writes as its
   * folded value, and the declarations a name was folded in, which carry the
   * annotation that says why
   */
  private planStaticValues(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    foldedBitmaps: ReadonlyMap<TExpression, bigint>,
  ): {
    readonly values: ReadonlyMap<TExpression, IPlannedStaticValue>;
    readonly notes: ReadonlySet<TDeclarationSyntax>;
  } {
    const values = new Map<TExpression, IPlannedStaticValue>();
    const notes = new Set<TDeclarationSyntax>();
    const typing = this.state.typingContext();
    for (const value of StaticInitializers.values(
      program,
      valuePositions.positions,
    )) {
      // ADR-034: a whole-bitmap operation on constants, which 2.1 folded at
      // the bitmap's width, is written as that value: a call to its field
      // clamp, or to ADR-044's helper, is no constant C takes here. An arm
      // of a conditional is written so too.
      const foldedHere = FilePlanner.foldedBitmapValues(
        value.value,
        foldedBitmaps,
      );
      for (const [written, planned] of foldedHere) values.set(written, planned);
      if (foldedHere.length > 0) continue;
      const planned = FilePlanner.staticValueOf(
        value,
        typing.program,
        typing.sourceFile,
      );
      if (planned === null) continue;
      values.set(value.value, {
        ...planned,
        clamps: ExpressionNodes.direct(value.value).flatMap((node) => {
          if (
            node.kind !== "binary" ||
            (node.level !== "additive" && node.level !== "multiplicative")
          ) {
            return [];
          }
          const overflow = this.overflowChain(node);
          return overflow === null
            ? []
            : [{ line: node.span.line, declaredAt: overflow.declaredAt }];
        }),
      });
      if (
        StaticInitializers.readsVariable(
          value.value,
          typing.program,
          typing.sourceFile,
        )
      ) {
        notes.add(value.declaration);
      }
    }
    return { values, notes };
  }

  /**
   * ADR-034: the parts of a static-storage value that are whole-bitmap
   * operations 2.1 folded, each with the constant it is written as: the
   * value itself, parentheses and all, or each such arm of the conditional
   * it is
   */
  private static foldedBitmapValues(
    value: TExpression,
    foldedBitmaps: ReadonlyMap<TExpression, bigint>,
  ): Array<readonly [TExpression, IPlannedStaticValue]> {
    const planned = (
      written: TExpression,
    ): Array<readonly [TExpression, IPlannedStaticValue]> => {
      const folded = foldedBitmaps.get(
        ExpressionShape.unparenthesized(written),
      );
      return folded === undefined
        ? []
        : [
            [
              written,
              {
                spelling: {
                  text: `0x${folded.toString(16).toUpperCase()}U`,
                  typeName: null,
                  verbatim: true,
                  casts: [],
                },
                narrowing: null,
                clamps: [],
              },
            ],
          ];
    };
    const whole = planned(value);
    if (whole.length > 0) return whole;
    const inner = ExpressionShape.unparenthesized(value);
    return inner.kind === "ternary"
      ? [...planned(inner.whenTrue), ...planned(inner.whenFalse)]
      : [];
  }

  /**
   * The value's folded spelling. A const cnx has no value for and C does
   * -- a char literal, a header macro -- named alone is spelled as that
   * const is where it is used, so C is given the literal or the macro (#1739)
   */
  private static staticValueOf(
    value: IStaticValue,
    program: IProgram,
    sourceFile: string,
  ): Omit<IPlannedStaticValue, "clamps"> | null {
    const settled = StaticInitializers.settle(value, program, sourceFile);
    // A value of no number or bool type folds only as the const it names (an
    // enum const, as its member)
    const named =
      value.typeName === null ||
      (settled !== null && StaticInitializers.cHasValue(settled))
        ? StaticInitializers.namedConst(value.value, program, sourceFile)
        : null;
    if (named === null && value.typeName === null) return null;
    if (
      named === null &&
      settled?.kind === "foreign" &&
      StaticInitializers.readsVariable(value.value, program, sourceFile)
    ) {
      return {
        spelling: {
          text: StaticInitializers.cText(value, program, sourceFile),
          typeName: value.typeName,
          verbatim: true,
          casts: [],
        },
        narrowing: null,
      };
    }
    if (named === null) {
      const spelling = PrivateConstSpelling.ofValue(
        program,
        settled,
        value.typeName!,
      );
      // 2.1 stopped every value cnx settled to nothing C can be given
      // (E0909, E0910); what is left is C's to evaluate as written
      invariant(
        spelling !== null ||
          settled === null ||
          StaticInitializers.cHasValue(settled),
        "2.1 rejects a static value with no spelling C takes",
      );
      return spelling === null ? null : { spelling, narrowing: null };
    }
    const cName = named.fullyQualifiedCName;
    const spelling = PrivateConstSpelling.spelling(program, cName);
    return spelling === null
      ? null
      : {
          spelling,
          narrowing: PrivateConstSpelling.narrowingOf(program, cName),
        };
  }

  private planInlinedScopeConsts(
    scope: Extract<TDeclarationSyntax, { kind: "scope" }>,
    cTypes: Set<string>,
    inlined: Set<TDeclarationSyntax>,
  ): void {
    const constants = this.transpileState.typingContext().program;
    const declaringScopePath =
      this.state.program?.scopePathOf(scope.name) ?? scope.name;
    const constructorArguments = new Set(
      scope.members.flatMap(({ declaration }) =>
        declaration.kind === "constructorDeclaration" &&
        // ADR-072: an instance's address is folded, so its const is inlined
        this.state.memberOf(declaringScopePath, declaration.name)?.kind !==
          "register"
          ? declaration.arguments.map((argument) => argument.name)
          : [],
      ),
    );
    for (const { declaration } of scope.members) {
      if (declaration.kind !== "variableDeclaration") continue;
      if (constructorArguments.has(declaration.name)) continue;
      const symbol = this.state.memberOf(declaringScopePath, declaration.name);
      invariant(
        symbol !== undefined,
        "3-Declare declares every scope variable",
      );
      const cName = symbol.fullyQualifiedCName;
      if (!PrivateConstSpelling.inlines(constants, cName)) continue;
      inlined.add(declaration);
      const narrowing = PrivateConstSpelling.narrowingOf(constants, cName);
      if (narrowing?.kind === "cast") cTypes.add(narrowing.cType);
      PrivateConstSpelling.spelling(constants, cName)?.casts.forEach((cType) =>
        cTypes.add(cType),
      );
    }
  }

  private planFile(
    program: IProgramSyntax,
    options: ICodeGeneratorOptions,
    typing: IFileTyping,
    functionParameters: IFilePlan["functionParameters"],
  ): IFilePlan {
    const valuePositions = typing.valuePositions;
    const clampedBitmapWrites = typing.clampedBitmapWrites;
    const decidedWholeBitmap = typing.wholeBitmapOperations;
    // Third review of #2604: each subscript length as 2.1 folded it once
    const foldedWidths = typing.subscriptWidths;
    const headerDeclares = options.header.publicInterface.declaredCNames;
    const selfInclude = this.planSelfInclude(options);
    const selfIncludeAdded = selfInclude !== null;
    const requirements = new PlannedRequirements(options.sourcePath);

    // Neither answer depends on what rendering turns out to produce, so
    // Render reads them rather than interpreting the state they came from.
    // #2275: a scope block another file's C holds is no declaration of this
    // file's C, so the file's callback typedefs do not stand above it
    const homes = options.scopeHomes.homes;
    const declarationPlan = DeclarationPlan.build(
      program.declarations.map((entry) =>
        entry.declaration.kind === "scope" && homes.has(entry.declaration.name)
          ? "other"
          : FilePlanner.declarationKindOf(entry.declaration),
      ),
      selfIncludeAdded,
      headerDeclares,
    );
    const decidedCTypes = new Set<string>();
    const characterWrites = this.planCharacterWrites(program, decidedCTypes);
    const stringCopies = this.planStringCopies(
      program,
      valuePositions,
      characterWrites,
      decidedCTypes,
    );
    const inlinedConsts = this.planInlinedConsts(program, decidedCTypes);
    const localLabels = this.planLocalLabels(program);
    const unreadLocals = this.planUnreadLocals(
      program,
      foldedWidths,
      localLabels,
    );
    const statics = this.planStaticValues(
      program,
      valuePositions,
      clampedBitmapWrites.folded,
    );
    const unwritten: IUnwrittenSyntax = {
      declarations: new Set([
        ...inlinedConsts,
        ...unreadLocals,
        ...this.registerInstances(program, decidedCTypes, requirements),
      ]),
      values: new Set(
        [...statics.values.keys()].flatMap((value) =>
          ExpressionNodes.direct(value),
        ),
      ),
    };
    const types = this.planTypeSites(program, unwritten);
    const nullInitialized = this.planNullInitialized(program, unwritten);
    const boundedStarts = this.planBoundedStarts(program, unwritten);
    // #1610: the NULL a C file writes is declared by <stddef.h>
    if (this.writesNull(program, unwritten, nullInitialized)) {
      requirements.require("stddef");
    }
    // Each planned type is written once 2.3 is done, so its include is decided here
    for (const plan of types.values()) {
      const requiredInclude = TypeGenerationHelper.getRequiredInclude(plan);
      if (requiredInclude) {
        requirements.require(requiredInclude);
      }
    }
    const comparisons = this.planComparisons(program, unwritten);
    // ADR-045: a string comparison is written as strcmp, from <string.h>
    if ([...comparisons.values()].includes(true)) {
      requirements.require("string");
    }
    this.planLengths(program, unwritten, requirements);
    const safeDivisions = this.planSafeDivisions(
      program,
      unwritten,
      decidedCTypes,
      requirements,
    );
    const casts = this.planCasts(program, unwritten);
    for (const [expression, cast] of casts) {
      // ADR-024: a saturating cast compares against <limits.h>'s macros
      if (cast.clampForm !== null) {
        requirements.require("limits");
      }
      if (cast.clampForm === "helper") {
        requirements.castHelper(cast.operandType!, expression.type.text);
      }
    }
    const negativeMinimums = FilePlanner.planNegativeMinimums(
      program,
      unwritten,
    );
    // MISRA 10.3: a minimum is written as its <limits.h> macro
    if (negativeMinimums.size > 0) {
      requirements.require("limits");
    }
    const complementCasts = this.planComplementCasts(program, unwritten);
    const bitmapClamps = this.planBitmapClamps(
      clampedBitmapWrites.values,
      requirements,
    );
    const compoundBitmapClamps = this.planBitmapClamps(
      clampedBitmapWrites.compounds,
      requirements,
    );
    const floatBits = this.planFloatBits(program, unwritten, decidedCTypes);
    const bitmapFieldWrites = this.planBitmapFieldWrites(program);
    // ADR-007: each union copy is checked by the float static assert
    const floatBitWrites = [...floatBits.writes.values()].filter(
      (write) => write !== null,
    ).length;
    for (let i = 0; i < floatBits.reads.size + floatBitWrites; i++) {
      requirements.require("float_static_assert");
    }
    const registerAccesses = new Map<
      IAssignmentSyntax,
      IPlannedRegisterAccess
    >();
    this.planRegisterAccesses(
      program,
      foldedWidths,
      registerAccesses,
      decidedCTypes,
    );
    const expectedTypes = this.planExpectedTypes(
      program,
      unwritten,
      valuePositions,
      types,
    );
    const wholeArrayWrites = this.planWholeArrayWrites(valuePositions);
    const wholeArrayArguments = this.planWholeArrayArguments(
      valuePositions,
      decidedCTypes,
    );
    const fillSizes = this.planFillSizes(valuePositions);
    const unnamedPlaces = UnnamedPlaces.plan(
      valuePositions,
      this.state.typingContext(),
      (typeName) =>
        userCType(
          typeName,
          this.state.symbolTable.checkNeedsStructKeyword(typeName),
        ),
    );
    const initializerForms = this.planStructInitializers(
      program,
      unwritten,
      expectedTypes,
      new Set([
        ...[...wholeArrayWrites.keys()].map((site) => site.value),
        ...wholeArrayArguments.keys(),
      ]),
      (initializer) =>
        UnnamedPlaces.assignedBy(initializer, valuePositions, unnamedPlaces),
    );
    const structInitializers = initializerForms.forms;
    const arrayReturns = this.planArrayReturns(valuePositions);
    const bufferCalls = this.planBufferCalls(program, unwritten);
    const boundedStores = BoundsNarrowing.ofStores(
      new Set(FilePlanner.writtenExpressions(program, unwritten)),
      this.state.typingContext(),
      (helper) =>
        FilePlanner.useOverflowHelper(helper, decidedCTypes, requirements),
    );
    const inPlaceCalls = FilePlanner.planInPlaceCalls(
      valuePositions,
      bufferCalls,
      boundedStores.arrays,
    );
    const declarationCopies = this.planDeclarationCopies(
      valuePositions,
      inPlaceCalls,
    );
    const narrowedStrings = this.planNarrowedStrings(
      boundedStores.arrays,
      valuePositions,
      this.state.typingContext(),
    );
    const builtStructInitializers = FilePlanner.planBuiltStructInitializers(
      structInitializers,
      stringCopies.fields,
      narrowedStrings,
    );
    const characterListStrings = this.state.cppMode
      ? this.planCharacterListStrings(
          valuePositions,
          stringCopies.fields,
          narrowedStrings,
        )
      : new Map<TExpression, string | null>();
    const lazy = this.planLazyOperands(
      program,
      unwritten,
      builtStructInitializers,
      stringCopies,
      FilePlanner.stringWriteCapacities(program, valuePositions, stringCopies),
      bufferCalls,
      expectedTypes,
      decidedCTypes,
    );
    FilePlanner.planElementCopyIndex(
      {
        wholeArrayWrites,
        declarationCopies,
        arrayReturns,
        copiesArray: lazy.copiesArray,
      },
      decidedCTypes,
    );
    const narrowings = this.planNarrowings(
      FilePlanner.withLoweredArms(expectedTypes, lazy.ternaries),
      valuePositions.positions,
      decidedCTypes,
      FilePlanner.writtenExpressions(program, unwritten),
      valuePositions.sites,
      requirements,
    );
    // #2622: an argument 2.1 judged of its parameter's own type (#1498) and
    // did not clamp (ADR-034)
    const isOwnTypedArgument = (argument: TExpression): boolean =>
      typing.sameTypeValues.has(ExpressionShape.unparenthesized(argument)) &&
      !bitmapClamps.has(argument);
    const wholeBitmap = this.planWholeBitmapOperations(
      program,
      unwritten,
      decidedWholeBitmap,
      decidedCTypes,
    );
    const clamps = this.planClamps(
      program,
      valuePositions,
      unwritten,
      wholeBitmap,
      decidedCTypes,
      requirements,
    );
    // After the clamps: an argument's cast asks whether its operation is
    // written as a call of an overflow helper (#2768)
    const argumentPlans = this.planArguments(
      typing,
      stringCopies.arguments,
      structInitializers,
      wholeArrayArguments,
      isOwnTypedArgument,
      this.writtenArgumentForms(clamps, complementCasts),
      decidedCTypes,
    );
    const entryLocals = EntryLocals.of(
      program.members.flatMap(({ declaration }) =>
        declaration.kind === "function" ? [declaration] : [],
      ),
      this.state.typingContext(),
      (helper) =>
        FilePlanner.useOverflowHelper(helper, decidedCTypes, requirements),
    );
    const boundedPartialWrites = this.planBoundedPartialWrites(
      program,
      (helper) =>
        FilePlanner.useOverflowHelper(helper, decidedCTypes, requirements),
    );
    const atomicForms = this.planInterruptSafety(
      program,
      valuePositions,
      bitmapFieldWrites,
      floatBits.writes,
      clamps.compound,
      wholeBitmap.compounds,
      decidedCTypes,
      requirements,
    );
    const atomicLoads = this.planAtomicLoads(
      program,
      unwritten,
      argumentPlans,
      options.declaredByHeader,
      options.scopeHomes.homes,
      decidedCTypes,
      requirements,
    );
    const bitWrites = this.planBitWriteValues(
      program,
      foldedWidths,
      bitmapFieldWrites,
      atomicForms,
      floatBits.writes,
      registerAccesses,
    );
    const sliceSources = new Map<IAssignmentSyntax, IPlannedSliceSource>();
    const compoundCasts = new Map<IAssignmentSyntax, string>();
    this.planAssignmentCTypes(
      program,
      valuePositions,
      atomicForms,
      clamps.compound,
      clamps.bounded,
      sliceSources,
      compoundCasts,
      decidedCTypes,
    );
    this.planLengthCTypes(program, unwritten, decidedCTypes);
    const includeDirectives = program.includes.map((include) =>
      this.transformIncludeDirective(include.written),
    );
    const decided: Omit<IFilePlan, "emission" | "setup" | "header"> = {
      program,
      functionParameters,
      arguments: argumentPlans,
      selfInclude,
      includeDirectives,
      scopeHomes: ScopeHomePlan.of(
        options.scopeHomes,
        options.header.ownIncludes,
        program.includes.map((include) => include.written),
        includeDirectives,
      ),
      inlinedConsts,
      foldedWidths,
      localLabels,
      unreadLocals,
      nullInitialized,
      boundedStarts,
      staticValues: statics.values,
      staticValueNotes: statics.notes,
      types,
      comparisons,
      casts,
      negativeMinimums,
      complementCasts,
      bitmapClamps,
      boundedStores: boundedStores.values,
      boundedArrayStores: boundedStores.arrays,
      narrowedStrings,
      characterListStrings,
      entryLocals,
      boundedPartialWrites,
      compoundBitmapClamps,
      wholeBitmapOperations: wholeBitmap.operations,
      wholeBitmapCompounds: wholeBitmap.compounds,
      floatBitReads: floatBits.reads,
      floatBitWrites: floatBits.writes,
      bitmapFieldWrites,
      atomicForms,
      atomicLoads,
      functionForwarders: this.planFunctionForwarders(
        typing.forwardedFunctions,
        options.scopeHomes.homes,
        options.forwardingHomes.homes,
        decidedCTypes,
        requirements,
      ),
      overloadPicks: FilePlanner.planOverloadPicks(
        typing.pickedOverloads,
        decidedCTypes,
      ),
      forwardingHomeHeaders: options.forwardingHomes.homeHeaders,
      cTypes: this.planCTypes(
        program,
        unwritten,
        types,
        bitmapFieldWrites,
        [
          ...decidedCTypes,
          ...negativeMinimums.values(),
          ...complementCasts.values(),
        ],
        headerDeclares,
      ),
      safeDivisions,
      overflowChains: clamps.chains,
      foldedChains: clamps.folded,
      overflowNegations: clamps.negations,
      boundedNegations: clamps.boundedNegations,
      compoundOverflows: clamps.compound,
      boundedCompounds: clamps.bounded,
      compoundCasts,
      registerAccesses,
      bitWriteValues: bitWrites.values,
      writerMaskedRanges: bitWrites.ranges,
      overflowHelpers: requirements.overflowHelpers,
      sliceSources,
      stringCopies: stringCopies.copies,
      characterWrites,
      stringValueForms: stringCopies.forms,
      substringCounts: this.planSubstringCounts(stringCopies.forms),
      stringFields: stringCopies.fields,
      stringCopyHelper: stringCopies.helper || lazy.copiesString,
      wholeArrayWrites,
      unnamedPlaces,
      heldStructInitializers: initializerForms.held,
      declarationCopies,
      fillSizes,
      builtStructInitializers,
      indexedLists: this.planIndexedLists(
        program,
        unwritten,
        structInitializers,
        builtStructInitializers,
      ),
      expectedTypes,
      narrowings,
      structInitializers,
      bufferCalls,
      inPlaceCalls,
      arrayReturns,
      stringReturns: stringCopies.returns,
      lazyOperands: lazy.operands,
      lazyTernaries: lazy.ternaries,
    };
    return {
      ...decided,
      emission: EmissionPlan.build(
        this.planEmissionFacts(decided, requirements, selfIncludeAdded),
      ),
      setup: this.state.fileSetup({
        parameters: this.parameters(),
        selfIncludeAdded,
        needsISR: requirements.requires("isr"),
        declarationPlan,
      }),
      header: options.header,
    };
  }

  /**
   * MISRA 7.2, ADR-014, #477: the type each value is rendered against, read
   * off 2.1's walk of where it stands. The innermost site that names a type
   * sets it; a comparison operand has none (#1032), and a function
   * argument's bare enum member stays unresolved.
   */
  /**
   * The type 2.3 writes a call's argument against: its parameter's, unless it
   * goes by reference as an lvalue, which is written as itself.
   */
  private argumentExpectedType(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): string | null {
    const passing = this.argumentPassing(site);
    const base = passing.param?.baseType;
    if (!base) return null;
    const call = site.call.ops[site.op];
    invariant(call?.kind === "call", "an argument site names a call");
    const argument = ExpressionShape.unparenthesized(
      call.arguments[site.argument],
    );
    if (passing.mode === "reference") {
      return this.getLvalueType(argument) === null ? base : null;
    }
    return this.takesPlainLiteral(argument, site, call.arguments.length)
      ? "int"
      : base;
  }

  /**
   * What an argument no parameter types is written at: 2.1's type for it, and
   * undefined where 2.1 has none
   */
  private untypedArgument(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): IPlannedExpectedType | undefined {
    const call = site.call.ops[site.op];
    invariant(call?.kind === "call", "an argument site names a call");
    const type = Evaluated.untypedArgument(
      call.arguments[site.argument],
      this.state.typingContext(),
    );
    if (type === undefined) return undefined;
    return type === null
      ? NO_EXPECTED_TYPE
      : { type, suppressBareEnumResolution: true };
  }

  /** A literal that is an `int`, which a C++ overload set takes as it is */
  private takesPlainLiteral(
    argument: TExpression,
    site: Extract<TValueSite, { kind: "argument" }>,
    argumentCount: number,
  ): boolean {
    const typing = this.state.typingContext();
    const type = OperandTyper.typeOf(argument, typing);
    const callee = this.callStepAt(site)?.callee ?? null;
    return (
      type !== null &&
      ValidTypeAssignment.isIntegerLiteral(type) &&
      PlanTyping.holdsPlainInts(argument, typing) &&
      callee !== null &&
      CallParameter.takesPlainLiteral(
        callee,
        site.argument,
        { ...typing, symbolTable: this.state.symbolTable },
        argumentCount,
      )
    );
  }

  /** The step of the call at `site` in its chain */
  private callStepAt(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): IChainStep | null {
    return CallParameter.stepAt(site.call, site.op, this.state.typingContext());
  }

  /** Where the function the call at `site` names is declared */
  private calleeDeclarationAt(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): ISourceSite | undefined {
    const name = this.callStepAt(site)?.callee;
    return name == null ? undefined : this.state.declarationOf(name);
  }

  /** #2117: the argument at `site` is one a scanf-family call's literal format fills */
  private filledByFormat(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): boolean {
    const callee = this.callStepAt(site)?.callee ?? null;
    const call = site.call.ops[site.op];
    invariant(call?.kind === "call", "an argument site names a call");
    if (callee === null) return false;
    const writes = ScanfFormat.writesOf(callee, call.arguments);
    return writes.kind === "literal" && writes.written.has(site.argument);
  }

  /** How the call at `site` passes its argument (#1991) */
  private argumentPassing(
    site: Extract<TValueSite, { kind: "argument" }>,
  ): IArgumentPassing {
    const step = this.callStepAt(site);
    const call = site.call.ops[site.op];
    invariant(call?.kind === "call", "an argument site names a call");
    const input = this.state;
    const callbackTypeFunction = CallArgumentPassing.callbackFunction(
      step?.before?.callbackTypeName ?? null,
      input,
    );
    // A call through a C function pointer names no function: 2.1 judged the
    // argument by the parameter it stored
    const pointed =
      site.pointedParameter &&
      CallParameter.signatureOf(site.pointedParameter.declared);
    return CallArgumentPassing.of(
      callbackTypeFunction ?? step?.callee ?? pointed,
      site.argument,
      input,
      this.queries,
      callbackTypeFunction === undefined,
      call.arguments.length,
    );
  }

  /**
   * How an argument to a C or C++ function is written: as is, by its address
   * for a pointer parameter, or as the pointer a callback-promoted parameter
   * already holds (#1991)
   */
  private cArgumentForm(
    expression: TExpression,
    param: IArgumentPassing["param"],
    site: Extract<TValueSite, { kind: "argument" }>,
    typing: IFileTyping,
  ): TCArgumentForm {
    const object = ExpressionShape.unparenthesized(expression);
    const id = ExpressionShape.simpleIdentifier(object);
    const declared = this.nameTypeOf(object);
    const typed = OperandTyper.typeOf(object, this.state.typingContext());
    const parameter =
      id === null
        ? undefined
        : this.parameterAt(id, FilePlanner.positionOf(object));
    return CArgumentAddress.formOf(
      {
        param,
        filledByFormat: this.filledByFormat(site),
        promotedHandle: parameter?.forcePointerSemantics ?? false,
        argType:
          this.directTypeOf(object) ??
          declared?.baseType ??
          HeaderVariable.named(object, this.state.typingContext())?.type ??
          null,
        argCType:
          typed?.typeName == null
            ? null
            : CPointerParameter.valueType(typed, typed.typeName),
        isArray: OperandTyper.decaysToPointer(typed),
        held: HeldCPointer.of(typing.heldCPointers, object),
      },
      this.queries,
      this.state.typingContext(),
    );
  }

  /**
   * #1668 (C7): the declared type of what an expression NAMES -- a variable
   * spelled bare, `this.x`, `global.x` or `Scope.x`, with nothing applied to
   * it -- and undefined for anything else.
   */
  nameTypeOf(expr: TExpression): TTypeInfo | undefined {
    const typing = this.state.typingContext();
    if (ExpressionShape.postfixView(expr) === null) return undefined;
    const chain = OperandTyper.chainOf(expr, typing);
    if (chain.steps.length !== DeclaredTypeInfo.nameSteps(chain)) {
      return undefined;
    }
    return DeclaredTypeInfo.ofChain(
      chain,
      typing.symbols,
      this.state.symbolTable,
      this.state.targetDescription,
    ).typeInfo;
  }

  /**
   * How each call argument is passed and written (#1991), and the C type its
   * form writes: a by-reference argument's temporary, cast or compound
   * literal, or a C++ enum class value's cast to its integer parameter (#304)
   */
  private planArguments(
    typing: IFileTyping,
    stringArguments: ReadonlyMap<TExpression, number>,
    structInitializers: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
    wholeArrayArguments: ReadonlyMap<TExpression, IPlannedWholeArrayWrite>,
    isOwnTypedArgument: (argument: TExpression) => boolean,
    writtenForms: IWrittenArgumentForms,
    cTypes: Set<string>,
  ): ReadonlyMap<TExpression, IPlannedArgument> {
    const typingContext = this.state.typingContext();
    const planned = new Map<TExpression, IPlannedArgument>();
    for (const [expression, site] of ArgumentSites.of(
      typing.valuePositions.sites,
    )) {
      const passing = this.argumentPassing(site);
      const base = passing.param?.baseType;
      const built = stringArguments.get(expression);
      const form: TArgumentForm | null =
        built === undefined
          ? this.argumentForm(
              expression,
              passing,
              wholeArrayArguments.get(expression),
              structInitializers,
              isOwnTypedArgument(expression),
            )
          : { kind: "string-built", capacity: built };
      const enumCast =
        passing.mode === "reference"
          ? null
          : CallArgumentPassing.cppEnumCast(
              this.directTypeOf(expression),
              base,
              this.queries,
            );
      // A string built into a buffer before the call (#2239) is the buffer,
      // which decays: never an object passed by its address (#1978)
      let cForm: TCArgumentForm | null = null;
      if (passing.mode === "c") {
        cForm =
          built === undefined
            ? this.cArgumentForm(expression, passing.param, site, typing)
            : "as-written";
      }
      // ADR-024: where C or C++ takes the parameter's type from the
      // argument, it is handed the type 2.1 evaluated the argument at (#2768)
      const passedType = Evaluated.passedType(expression, typingContext);
      const passedTypeCast =
        passedType === undefined
          ? null
          : PassedTypeCast.of(expression, passedType, writtenForms);
      planned.set(expression, {
        passing,
        form,
        cForm,
        enumCast,
        passedTypeCast,
      });
      const cType = form === null ? enumCast : ArgumentForm.cTypeOf(form);
      if (cType !== null) cTypes.add(cType);
      if (passedTypeCast !== null) {
        cTypes.add(passedTypeCast);
        // ADR-024: handed its own type, wherever the function is declared
        AdrProvenance.record(
          "024",
          expression.span,
          PASSED_TYPE,
          this.calleeDeclarationAt(site),
        );
      }
    }
    return planned;
  }

  /**
   * How 2.3 writes a value, from what 2.2 has decided of it: the facts
   * `PassedTypeCast` asks of an argument (#2768)
   */
  private writtenArgumentForms(
    clamps: Pick<
      ReturnType<FilePlanner["planClamps"]>,
      "chains" | "negations" | "boundedNegations"
    >,
    complementCasts: ReadonlyMap<TExpressionOf<"unary">, string>,
  ): IWrittenArgumentForms {
    const typingContext = this.state.typingContext();
    const constants = this.transpileState.typingContext().program;
    const scalarOf = (expression: TExpression): IOperandType | null => {
      const operand = OperandTyper.typeOf(expression, typingContext);
      return operand?.dimensions.length === 0 ? operand : null;
    };
    return {
      isInlinedConst: (expression) => {
        const reached = WrittenBinding.ofExpression(expression, typingContext);
        return (
          reached?.binding?.kind === "variable" &&
          reached.ops.length === 0 &&
          PrivateConstSpelling.inlines(
            constants,
            reached.binding.symbol.fullyQualifiedCName,
          )
        );
      },
      isWrittenAtItsType: (expression) => {
        if (expression.kind === "unary") {
          return (
            clamps.negations.has(expression) ||
            clamps.boundedNegations.has(expression) ||
            complementCasts.has(expression)
          );
        }
        const chain = clamps.chains.get(expression);
        return (
          chain != null &&
          (chain.reductions !== null || chain.operations.at(-1) != null)
        );
      },
      fixedType: (expression) => {
        const operand = scalarOf(expression);
        return operand?.cType === null ? operand.typeName : null;
      },
      valueType: (expression) => scalarOf(expression)?.typeName ?? null,
    };
  }
  /**
   * A by-reference argument's form. A list or a string for an array
   * parameter is its temporary however the parameter is passed: C has no
   * braced list as an argument, whether a cnx array parameter takes it by
   * reference or a C header's array typedef by value (#1754 review).
   */
  private argumentForm(
    expression: TExpression,
    passing: ReturnType<FilePlanner["argumentPassing"]>,
    array: IPlannedWholeArrayWrite | undefined,
    structInitializers: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
    isOwnTypedObject: boolean,
  ): TArgumentForm | null {
    if (array !== undefined) return { kind: "array-temp", array };
    if (passing.mode !== "reference") return null;
    if (this.isArrayValue(expression, passing)) {
      return { kind: "array" };
    }
    return this.bitmapArgumentForm(
      expression,
      this.referenceForm(expression, passing, structInitializers),
      passing,
      isOwnTypedObject,
    );
  }

  /**
   * #2622: C takes a read-only bitmap parameter through a pointer to the
   * bitmap. An object of the bitmap's own type that 2.1 left unclamped is
   * passed at its address. Any other value -- a literal, an operator's or a
   * call's result, a conditional, a bit range, a field, an object of another
   * type, or a value 2.1 clamped -- is written whole into a compound literal
   * of the bitmap (ADR-034), the copy a C++ `const` reference binds.
   */
  private bitmapArgumentForm(
    expression: TExpression,
    form: TArgumentForm,
    passing: IArgumentPassing,
    isOwnTypedObject: boolean,
  ): TArgumentForm {
    const param = passing.param;
    if (
      this.state.cppMode ||
      !passing.pointer ||
      param?.isConst !== true ||
      !DeclaredTypeFacts.isBitmap(this.state.symbols, param.baseType)
    ) {
      return form;
    }
    const isObject = form.kind === "identifier" || form.kind === "lvalue";
    if (isObject && isOwnTypedObject) return form;
    // ADR-034: a value written whole to the bitmap, wherever it is declared
    AdrProvenance.record(
      "034",
      expression.span,
      ARGUMENT_WRITTEN_WHOLE,
      this.state.declarationOf(param.baseType),
    );
    return {
      kind: "rvalue",
      compoundLiteral: CallExprUtils.mapTypeToCType(param.baseType),
    };
  }

  /**
   * ADR-014: a ternary of arrays for an array parameter is passed as it
   * stands, the way each of its arms would be; the arms are 2.1's to check.
   * #1209: so is a call returning an array, which stands for the temporary
   * it filled.
   */
  private isArrayValue(
    expression: TExpression,
    passing: IArgumentPassing,
  ): boolean {
    const typing = this.state.typingContext();
    const inner = ExpressionShape.unparenthesized(expression);
    return (
      passing.param?.isArray === true &&
      (inner.kind === "ternary" ||
        OperandTyper.typeOf(inner, typing)?.form.kind === "call") &&
      OperandTyper.arrayArms(expression, typing) !== null
    );
  }

  /**
   * A by-reference argument's form. A `mut` parameter's argument is an object
   * 2.1 accepted (E0915), so it is never passed as a temporary.
   */
  private referenceForm(
    expression: TExpression,
    passing: IArgumentPassing,
    structInitializers: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
  ): TArgumentForm {
    const object = ExpressionShape.unparenthesized(expression);
    const instance = OperandTyper.registerInstanceOf(
      object,
      this.state.typingContext(),
    );
    if (instance !== null) return this.registerForm(instance);
    const form = ArgumentForm.of(
      this.boundArgumentName(object) !== null,
      passing.param?.baseType,
      this.argumentShape(object, structInitializers),
      this.state.cppMode,
      passing.param?.isConst ?? false,
      passing.pointer,
    );
    invariant(
      passing.param?.isConst !== false ||
        (MutArgument.isWritable(expression, this.state.typingContext()) &&
          form.kind !== "rvalue"),
      "2.1 rejected every `mut` argument that is not an object (ADR-006, E0915)",
    );
    return form;
  }

  /** ADR-072: an instance passed to a register parameter, at its address */
  private registerForm(instance: string): TArgumentForm {
    const register = this.state.program?.symbolByCName(instance);
    invariant(
      RegisterInstance.isInstance(register) &&
        register.registerType !== null &&
        register.baseAddress !== null,
      `2.1 rejected an instance whose address does not fold (E0931, '${instance}')`,
    );
    return {
      kind: "register",
      pointer: `(${register.registerType}*)${RegisterAddress.render(register.baseAddress)}`,
    };
  }

  private planExpectedTypes(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    valuePositions: IValuePositions,
    types: ReadonlyMap<TTypeSyntax, IPlannedType>,
  ): ReadonlyMap<TExpression, IPlannedExpectedType> {
    const typeScopes = new Map(
      TypeSites.of(program, unwritten).map((site) => [site.type, site.scope]),
    );
    const scopeMembers = new Set<IVariableDeclarationSyntax>(
      program.members.flatMap(({ declaration, scope }) =>
        scope !== null && declaration.kind === "variableDeclaration"
          ? [declaration]
          : [],
      ),
    );
    const forInits = new Set<IVariableDeclarationSyntax>(
      program.members.flatMap((entry) =>
        StatementNodes.in(entry.declaration).flatMap((statement) =>
          statement.kind === "for" &&
          statement.init?.kind === "variableDeclaration"
            ? [statement.init]
            : [],
        ),
      ),
    );
    // A string outside a scope is copied in by the string helpers, so neither
    // it nor its indexes are written against a type
    const copiesString = (declaration: IVariableDeclarationSyntax): boolean => {
      const type = declaration.type;
      const element = type.kind === "array" ? type.element : type;
      return element.kind === "string" && !scopeMembers.has(declaration);
    };
    const inlined = new Set<IVariableDeclarationSyntax>(
      [...unwritten.declarations].flatMap((declaration) =>
        declaration.kind === "variableDeclaration" ? [declaration] : [],
      ),
    );
    const spellDeclared = (
      declaration: IVariableDeclarationSyntax,
    ): string | null => {
      // An inlined const's initializer is never written, so nothing in it is
      // written against its type
      if (inlined.has(declaration)) return null;
      const type = declaration.type;
      if (copiesString(declaration)) return null;
      const planned = types.get(type);
      // A scope's string is the char array it is declared as, not copied in
      // by the string helpers, so it is written against its C type
      const element = type.kind === "array" ? type.element : type;
      if (scopeMembers.has(declaration) && element.kind === "string") {
        return planned === undefined ? null : this.cTypeOf(planned);
      }
      if (forInits.has(declaration)) {
        return planned === undefined ? null : this.cTypeOf(planned);
      }
      return (
        TypeNameLadder.resolveWrittenName(
          type,
          this.state.scopePathOf(typeScopes.get(type) ?? null),
          this.state.typeBindingDeps(),
        ) ?? type.text
      );
    };
    const spellSite = (at: IValueSite, outer: string | null): string | null => {
      const site = at.site;
      switch (site.kind) {
        case "declaration":
          return spellDeclared(site.declaration);
        case "assignment":
          return this.assignedValueType(at.destination, site.window);
        case "return": {
          // #1209: an array's list is written against its element type
          const returned = site.function.returnType;
          return returned.kind === "array"
            ? returned.element.text
            : returned.text;
        }
        case "field":
          return outer === null
            ? null
            : (this._resolveFieldType(
                site.field,
                this.state.symbolTable?.getStructFieldTypes(outer),
              ) ?? null);
        case "index":
          return "size_t";
        default:
          return null;
      }
    };
    const resolved = new Map<IValueSite, IPlannedExpectedType | null>();
    const within = (
      type: string | null,
      outer: IPlannedExpectedType | null,
      suppressBareEnumResolution: boolean,
    ): IPlannedExpectedType | null =>
      type === null ? outer : { type, suppressBareEnumResolution };
    const resolve = (at: IValueSite | null): IPlannedExpectedType | null => {
      if (at === null) return NO_EXPECTED_TYPE;
      if (at.site.kind === "comparison") return NO_EXPECTED_TYPE;
      // A target's index, or a copied string's, is written against no type
      const outerSite = at.outer?.site;
      if (
        at.site.kind === "index" &&
        (outerSite?.kind === "target" ||
          (outerSite?.kind === "declaration" &&
            copiesString(outerSite.declaration)))
      ) {
        return NO_EXPECTED_TYPE;
      }
      const known = resolved.get(at);
      if (known !== undefined) return known;
      const outer = resolve(at.outer);
      // A site with a type sets it, and one without leaves the outer one's.
      // A function argument's suppresses its bare enum member (#872), and a
      // struct field's names its own, even in an argument (ADR-017)
      let planned: ReturnType<typeof within>;
      if (at.site.kind === "argument") {
        // One no parameter types never takes the type its call lands in
        const startsItsOwn =
          at.site.hasNoParameter || insideUntypedArgument(at);
        planned =
          this.untypedArgument(at.site) ??
          within(
            at.site.hasNoParameter ? null : this.argumentExpectedType(at.site),
            startsItsOwn ? NO_EXPECTED_TYPE : outer,
            true,
          );
      } else {
        const spelled = outer === null ? null : spellSite(at, outer.type);
        planned = within(
          spelled,
          outer,
          at.site.kind !== "field" &&
            (outer?.suppressBareEnumResolution ?? false),
        );
      }
      resolved.set(at, planned);
      return planned;
    };
    const expressions = [...valuePositions.positions.keys()];
    const planned = new Map<TExpression, IPlannedExpectedType>();
    for (const expression of expressions) {
      const at = valuePositions.sites.get(expression) ?? null;
      const expected = resolve(at);
      if (expected !== null) planned.set(expression, expected);
    }
    return planned;
  }

  /**
   * ADR-004: the `uintN_t` each byte-aligned write to a write-only register
   * member is written through, and the byte it starts at: the member's
   * address, a number 1.4 settled (ADR-072, #2022), plus the range's start.
   */
  private planRegisterAccesses(
    program: IProgramSyntax,
    widths: ReadonlyMap<TExpression, number>,
    accesses: Map<IAssignmentSyntax, IPlannedRegisterAccess>,
    cTypes: Set<string>,
  ): void {
    const symbols = this.state.symbols!;
    const sites = FilePlanner.assignmentSites(program);
    for (const site of sites) {
      const range = AssignmentTarget.parts(site.target).ops.at(-1);
      // The register member the typer names, however it is spelled (#2185)
      const step = this.targetDeclaration(site.target).last;
      const member =
        step?.subscript === "bit_range" ? step.beforeRegisterMember : null;
      if (
        !member ||
        range?.kind !== "subscript" ||
        BitmapFieldStep.writesOneBit(step, null)
      ) {
        continue;
      }
      // #2022: the member's whole address, as 1.4 settled it; a register
      // parameter's member has none, so its writes stay masked words
      const memberAddress = symbols.registerMemberAddresses.get(member);
      if (
        memberAddress === undefined ||
        !RegisterAccessMode.narrowsByteAlignedRange(
          symbols.registerMemberAccess.get(member),
        )
      ) {
        continue;
      }
      const start = this.tryEvaluateConstant(range.start);
      // The width 2.1 folded once and stored, the one E0872 judged (third
      // review of #2604)
      const cType = RegisterMmio.accessType(
        start,
        SubscriptWidth.written(null, range, widths) ?? undefined,
      );
      // `accessType` answers only for a known, byte-aligned start
      if (cType === null || start === undefined) continue;
      accesses.set(site, {
        cType,
        address: memberAddress + BigInt(start / 8),
      });
      cTypes.add(cType);
    }
  }

  /**
   * ADR-015 / #1610: each declaration whose zero is the null pointer -- a
   * scalar with no initializer whose C value is a pointer, at file scope, in
   * a scope or in a body. That is the declaration's own `DeclaredPointer`
   * answer, the one its `*` is written from, or a pointer typedef (#957),
   * which needs no `*`. An array of handles keeps ADR-015's brace zero (#996).
   */
  private planNullInitialized(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlySet<IVariableDeclarationSyntax> {
    // A scope member or local is typed without its `kind`, so it is looked up by node
    const unwrittenNodes: ReadonlySet<ISyntaxNode> = unwritten.declarations;
    return new Set(
      FilePlanner.variableDeclarations(program).filter(
        (decl) =>
          !decl.initializer &&
          !unwrittenNodes.has(decl) &&
          !FilePlanner.isArrayDeclaration(decl) &&
          this.state.holdsPointer(decl),
      ),
    );
  }

  /**
   * ADR-044 (#2602): where each bounded variable the file declares without
   * an initializer starts, at any site, when its bounds exclude 0 -- its
   * `low`, which its declaration writes where ADR-015 writes a zero. One
   * whose bounds hold 0 starts at that zero, and is not listed. An array's
   * start is each element's.
   */
  private planBoundedStarts(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<IVariableDeclarationSyntax, IConstSpelling> {
    const unwrittenNodes: ReadonlySet<ISyntaxNode> = unwritten.declarations;
    const typing = this.state.typingContext();
    const starts = new Map<IVariableDeclarationSyntax, IConstSpelling>();
    for (const decl of FilePlanner.variableDeclarations(program)) {
      if (decl.initializer || unwrittenNodes.has(decl)) continue;
      if (decl.modifiers.overflowBounds === null) continue;
      const place = OperandTyper.withOverflow(
        OperandTyper.typeOfDeclaration(decl, typing),
        decl.modifiers.overflow,
        decl.modifiers.overflowBounds,
        typing,
      );
      const start =
        place === null ? null : BoundsNarrowing.startOf(place, typing.program);
      if (start !== null) starts.set(decl, start);
    }
    return starts;
  }

  /**
   * Every variable the file declares with ADR-015's zero: at file scope, in a
   * scope, in a body, and in a `for` header (#2334), which `zeroOf` writes
   * through the same decision
   */
  private static variableDeclarations(
    program: IProgramSyntax,
  ): IVariableDeclarationSyntax[] {
    return program.members.flatMap((entry) => [
      ...(entry.declaration.kind === "variableDeclaration"
        ? [entry.declaration]
        : []),
      ...StatementNodes.in(entry.declaration).flatMap((statement) =>
        statement.kind === "variableDeclaration" ? [statement] : [],
      ),
    ]);
  }

  /**
   * #1610: whether the file writes `NULL` -- a written `NULL` literal, or a
   * null-initialized declaration -- which `<stddef.h>` declares. The answer
   * follows the spelling `CppModeHelper.nullLiteral` writes, so C++'s
   * `nullptr` needs no header.
   */
  private writesNull(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    nullInitialized: ReadonlySet<IVariableDeclarationSyntax>,
  ): boolean {
    if (CppModeHelper.nullLiteral(this.state) !== "NULL") return false;
    if (nullInitialized.size > 0) return true;
    return FilePlanner.writtenExpressions(program, unwritten).some(
      (expression) =>
        expression.kind === "literal" && expression.literalKind === "null",
    );
  }

  /**
   * Issue #500: both spellings make an array -- C-style trailing dimensions
   * and the cnx array type. The one predicate for a local, a scope member
   * and a file-scope variable.
   */
  static isArrayDeclaration(decl: IVariableDeclarationSyntax): boolean {
    return decl.dimensions.length > 0 || decl.type.kind === "array";
  }

  /**
   * The `uint32_t` 2.3 writes a length in (#1760): a logical bit or byte
   * length of an array with a dimension that does not fold (a C macro) is a
   * product, a runtime one a helper's, and strlen's, cast to the char count's
   * type (#1742). The memory row is cast to its own type (#1806).
   */
  private planLengthCTypes(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    cTypes: Set<string>,
  ): void {
    for (const { step, name, rule } of this.lengthReads(program, unwritten)) {
      const unfolded =
        rule.kind === "logical" &&
        name.unit !== "element_count" &&
        step.before?.dimensions.some((dim) => typeof dim !== "number");
      const helper = LengthProperty.helperOf(rule) !== null;
      if (unfolded || rule.kind === "string" || helper) {
        cTypes.add(LengthProperty.PRODUCT_C_TYPE);
      }
      if (rule.kind === "memory") {
        cTypes.add(LengthProperty.MEMORY_C_TYPE);
      }
      // `sizeof(bool)`: the C type a memory length measures (2.3's memoryCType)
      const primitive = TYPE_MAP[step.before?.typeName ?? ""];
      if (rule.kind === "memory" && primitive !== undefined) {
        cTypes.add(primitive);
      }
      // a runtime integer length's helper takes the value widened to 64 bits
      if (helper) cTypes.add("uint64_t");
      if (rule.kind === "decimal" && rule.signed) cTypes.add("int64_t");
    }
  }

  /**
   * The C types 2.3 writes for an assignment's own form: a slice write's
   * element type (#1081), and MISRA 10.3's cast back to a narrow variable
   * that a compound write promotes to `int` (#845). A field or an element is
   * written `op=`, with no cast.
   */
  private planAssignmentCTypes(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    atomicForms: ReadonlyMap<IAssignmentSyntax, IPlannedAtomic | null>,
    compoundOverflows: ReadonlyMap<IAssignmentSyntax, unknown>,
    boundedCompounds: ReadonlyMap<IAssignmentSyntax, unknown>,
    sliceSources: Map<IAssignmentSyntax, IPlannedSliceSource>,
    compoundCasts: Map<IAssignmentSyntax, string>,
    cTypes: Set<string>,
  ): void {
    const typing = this.state.typingContext();
    const sites = FilePlanner.assignmentSites(program);
    for (const site of sites) {
      // #2385: an integer written into a string's characters is split into
      // bytes as a slice's is, `s[i]` as `s[i, 1]`; any other value written
      // into them is no slice source
      const write =
        site.compound === null
          ? CharacterWrite.of(site.target, site.value, typing)
          : null;
      if (write !== null) {
        const span = OperandTyper.characterSpan(site.target, typing);
        if (write === "integer" && span !== null) {
          // A string's bytes are cast through uint8_t (MISRA 10.8)
          cTypes.add("uint8_t");
          this.planSliceSource(site, span.count, 1, sliceSources, cTypes);
        }
        continue;
      }
      const last = OperandTyper.chainOf(site.target, typing).steps.at(-1);
      if (last?.subscript === "array_slice") {
        const element = last.before?.typeName ?? null;
        invariant(element !== null, "a sliced buffer names its element type");
        cTypes.add(TYPE_MAP[element] ?? "uint8_t");
        const slice = AssignmentTarget.parts(site.target).ops.at(-1);
        invariant(
          slice?.kind === "subscript",
          "a slice write ends in a subscript",
        );
        const lengthValue = this.tryEvaluateConstant(slice.length);
        invariant(
          lengthValue !== undefined,
          "2.1 folded the slice length (E0859)",
        );
        this.planSliceSource(
          site,
          lengthValue,
          SliceSource.elementBytes(
            this.targetDeclaration(site.target).typeInfo,
          ),
          sliceSources,
          cTypes,
        );
        continue;
      }
      if (site.compound === null || (atomicForms.get(site) ?? null) !== null) {
        continue;
      }
      // ADR-044 (#2602): a compound into a bounded place stores a helper's result
      if (boundedCompounds.has(site)) continue;
      if (AssignmentTarget.parts(site.target).ops.length > 0) continue;
      // The target's type as 2.1's walk settled it (#2722)
      const written = ValuePositions.assignedTo(valuePositions.sites, site);
      const baseType = written?.typeName ?? null;
      if (
        written === null ||
        baseType === null ||
        baseType === "int" ||
        NarrowingCastHelper.getPromotedType(baseType) !== "int"
      ) {
        continue;
      }
      const cOp = AssignmentOperatorMapper.toCOperator(
        site.compound.operator,
        site.operatorSpan.line,
      );
      if (
        COMPOUND_TO_BINARY[cOp] !== undefined &&
        (compoundOverflows.get(site) ?? null) === null
      ) {
        const cType = TYPE_MAP[baseType] ?? baseType;
        compoundCasts.set(site, cType);
        cTypes.add(cType);
      }
    }
  }

  /**
   * ADR-044: the overflow helper each operator of an integer chain calls, as
   * `OverflowHelper` decides it, or null for plain C. Each operator is decided
   * where it stands, so `a * b / c` is `cnx_clamp_mul_u32(a, b) / c` (#1790);
   * a chain with no helper at all is plain C.
   */
  private overflowChain(
    expr: TExpressionOf<"binary">,
  ): IPlannedOverflowChain | null {
    const typing = this.state.typingContext();
    const evaluated = Evaluated.operation(expr, typing);
    const cnxType = this.compositeClampType(expr);
    if (evaluated.overflowBounds !== null) {
      return this.boundedChain(expr, evaluated, cnxType);
    }
    if (cnxType === null || TypeCheckUtils.usesNativeArithmetic(cnxType)) {
      return null;
    }
    const behavior = evaluated.overflow;
    if (behavior === null) return null;
    return this.chainOf(expr, this.linkHelpers(expr, behavior, cnxType));
  }

  /**
   * ADR-044 (#2602): an operation over operands of the same bounds reduces
   * the exact value of every link into them, so 2.2 plans a reduction on
   * every link or none, and the store reads that 2.1 decided it
   * (`BoundsNarrowing.trustedBoundsOf`). A `clamp` link keeps its saturating
   * helper, which the reduction narrows; a `wrap` link's helper computes the
   * operation itself.
   */
  private boundedChain(
    expr: TExpressionOf<"binary">,
    evaluated: IEvaluation,
    cnxType: string | null,
  ): IPlannedOverflowChain {
    const behavior = evaluated.overflow;
    const bounds = evaluated.overflowBounds;
    invariant(
      cnxType !== null &&
        !TypeCheckUtils.usesNativeArithmetic(cnxType) &&
        behavior !== null &&
        bounds !== null,
      `an operation with bounds runs at an integer type (E0955, line ${expr.span.line})`,
    );
    const typing = this.state.typingContext();
    const declaredAt = BindingSite.ofOperands(expr.operands, typing);
    return {
      operations:
        behavior === "clamp"
          ? this.linkHelpers(expr, behavior, cnxType)
          : expr.operators.map(() => null),
      reductions: BoundsNarrowing.ofLinks(
        expr.operators,
        behavior,
        bounds,
        cnxType,
        typing.program,
        declaredAt ?? "its-position",
      ),
      declaredAt,
    };
  }

  /** The helper each operator of an integer chain calls, or null for plain C */
  private linkHelpers(
    expr: TExpressionOf<"binary">,
    behavior: TOverflowBehavior,
    cnxType: string,
  ): (IPlannedOverflowHelper | null)[] {
    const typing = this.state.typingContext();
    return expr.operators.map((operator, index) =>
      OverflowHelper.of(
        behavior,
        operator,
        cnxType,
        PlanTyping.constantValue(expr.operands[index + 1], typing),
        this.state.debugMode,
      ),
    );
  }

  /**
   * ADR-044: which written chains and compound writes of an integer call an
   * overflow helper, and which. In a mixed chain like `a * b / c` of a `clamp`
   * `u32` the `*` saturates and the `/` stays plain C (#1790).
   */
  private planClamps(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    unwritten: IUnwrittenSyntax,
    wholeBitmap: {
      readonly operations: ReadonlyMap<TExpression, IPlannedBitmapOperation>;
      readonly compounds: ReadonlyMap<
        IAssignmentSyntax,
        IPlannedBitmapOperation
      >;
    },
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): {
    readonly chains: ReadonlyMap<TExpression, IPlannedOverflowChain | null>;
    readonly folded: ReadonlyMap<TExpression, string>;
    readonly negations: ReadonlyMap<
      TExpressionOf<"unary">,
      IPlannedOverflowHelper
    >;
    readonly boundedNegations: ReadonlyMap<
      TExpressionOf<"unary">,
      IPlannedLinkReduction
    >;
    readonly compound: ReadonlyMap<
      IAssignmentSyntax,
      IPlannedOverflowHelper | null
    >;
    readonly bounded: ReadonlyMap<IAssignmentSyntax, IPlannedLinkReduction>;
  } {
    const use = (helper: IPlannedOverflowHelper): void =>
      FilePlanner.useOverflowHelper(helper, cTypes, requirements);

    const chains = new Map<TExpression, IPlannedOverflowChain | null>();
    const folded = new Map<TExpression, string>();
    const negations = new Map<TExpressionOf<"unary">, IPlannedOverflowHelper>();
    const boundedNegations = new Map<
      TExpressionOf<"unary">,
      IPlannedLinkReduction
    >();
    for (const expr of FilePlanner.writtenExpressions(program, unwritten)) {
      if (expr.kind === "unary") {
        const reduction = this.boundedNegation(expr);
        if (reduction !== null) {
          boundedNegations.set(expr, reduction);
          use(reduction.narrowing.helper);
        }
        // A `wrap` reduction's helper computes the negation itself
        const negation =
          reduction?.ofOperands === true ? null : this.overflowNegation(expr);
        if (negation !== null) {
          negations.set(expr, negation);
          use(negation);
        }
        continue;
      }
      if (expr.kind !== "binary") continue;
      if (expr.level !== "additive" && expr.level !== "multiplicative") {
        continue;
      }
      // ADR-034: a whole bitmap's value is its unsigned integer, so its
      // chain saturates at the bitmap's width, not at its operands' types
      const atBitmap = wholeBitmap.operations.get(expr);
      const chain =
        atBitmap === undefined
          ? this.overflowChain(expr)
          : this.bitmapOverflowChain(expr, atBitmap);
      chains.set(expr, chain);
      // #2419: a chain with a helper is not folded, though its operands
      // render as integers -- a private const is written as its value
      const value =
        chain === null && atBitmap === undefined
          ? this.foldedChain(expr)
          : null;
      if (value !== null) folded.set(expr, value);
      chain?.operations.forEach((helper) => {
        if (helper !== null) use(helper);
      });
      chain?.reductions?.forEach((reduction) =>
        use(reduction.narrowing.helper),
      );
    }

    const compound = new Map<
      IAssignmentSyntax,
      IPlannedOverflowHelper | null
    >();
    const bounded = new Map<IAssignmentSyntax, IPlannedLinkReduction>();
    const typing = this.state.typingContext();
    for (const site of FilePlanner.assignmentSites(program)) {
      compound.set(site, null);
      if (site.compound === null) continue;
      const atBitmap = wholeBitmap.compounds.get(site);
      let clamp: IPlannedOverflowHelper | null;
      let reduction: IPlannedLinkReduction | null = null;
      if (atBitmap === undefined) {
        // 2.1's evaluation of the compound, read once for its helper and
        // its bounds
        const evaluated = Evaluated.compound(site, typing);
        clamp = this.overflowOfIntegerWrite(
          site,
          evaluated,
          valuePositions,
          typing,
        );
        reduction = BoundsNarrowing.ofCompound(
          ValuePositions.destinationOf(valuePositions.sites, site.value),
          evaluated,
          site.compound.operator,
          typing,
        );
      } else {
        // ADR-044 (#2602): a bitmap takes no bounds (E0955)
        clamp = FilePlanner.bitmapOverflowHelper(
          WholeBitmapOperation.ofCompound(site.compound.operator),
          atBitmap,
          0,
        );
      }
      if (reduction !== null) {
        bounded.set(site, reduction);
        use(reduction.narrowing.helper);
      }
      // A `wrap` reduction's helper computes the operation itself
      if (clamp === null || reduction?.ofOperands === true) continue;
      use(clamp);
      compound.set(site, clamp);
    }
    return { chains, folded, negations, boundedNegations, compound, bounded };
  }

  /**
   * #1175: an arithmetic chain's value when it is a constant expression:
   * 2.1's fold of it (#1754), at the widest signed type, so `i64 big <-
   * 2147483647 + 1` is 2147483648 (#1863 review). Null for any other chain
   */
  private foldedChain(expr: TExpression): string | null {
    const constant = Evaluated.operation(
      expr,
      this.state.typingContext(),
    ).constant;
    const value =
      constant?.kind === "value"
        ? ConstantEvaluator.toNumber(constant.value)
        : undefined;
    return value === undefined ? null : String(value);
  }

  /**
   * ADR-044: the helper a compound write to an integer calls, from the type
   * the write stores, which 2.1's walk settled as the value's destination
   * (#1754), and the evaluation 2.1 decided for the compound: its behavior
   * and the type it computes in (`AssignmentClassifier.overflowOfWrite`)
   */
  private overflowOfIntegerWrite(
    site: IAssignmentSyntax,
    evaluation: IEvaluation,
    valuePositions: IValuePositions,
    typing: ReturnType<TranspileState["typingContext"]>,
  ): IPlannedOverflowHelper | null {
    const written = ValuePositions.assignedTo(valuePositions.sites, site);
    const operand = WrittenOperand.of(site);
    return AssignmentClassifier.overflowOfWrite(
      written,
      evaluation.overflow,
      site.compound?.operator ?? "<-",
      evaluation.type,
      operand.kind === "missing"
        ? null
        : PlanTyping.constantValue(operand, typing),
      this.state.debugMode,
    );
  }

  /**
   * ADR-034: the ADR-044 helper one operator of a whole-bitmap operation
   * calls: its bitmap's unsigned integer's, when both values the operator
   * joins fit the bitmap's width (`saturatesAt`); null for an operator that
   * cannot overflow, and for one with a wider operand. `link` is the
   * operator's index in its level, 0 for a compound.
   */
  private static bitmapOverflowHelper(
    operator: string | null,
    planned: IPlannedBitmapOperation,
    link: number,
  ): IPlannedOverflowHelper | null {
    const bits = planned.saturatesAt[link] ?? null;
    if (operator === null || bits === null) return null;
    return OverflowHelper.ofBitmap(operator, bits);
  }

  /**
   * ADR-034: a whole-bitmap chain's helpers, each operator decided where
   * it stands, as `overflowChain` decides an integer's
   */
  private bitmapOverflowChain(
    expr: TExpressionOf<"binary">,
    planned: IPlannedBitmapOperation,
  ): IPlannedOverflowChain | null {
    return this.chainOf(
      expr,
      expr.operators.map((operator, link) =>
        FilePlanner.bitmapOverflowHelper(operator, planned, link),
      ),
    );
  }

  /** A chain's helpers, or null when no operator of it calls one */
  private chainOf(
    expr: TExpressionOf<"binary">,
    operations: ReadonlyArray<IPlannedOverflowHelper | null>,
  ): IPlannedOverflowChain | null {
    if (operations.every((helper) => helper === null)) return null;
    return {
      operations,
      reductions: null,
      declaredAt: BindingSite.ofOperands(
        expr.operands,
        this.state.typingContext(),
      ),
    };
  }

  /**
   * ADR-044 (#2418, #2602): a unary `-` over a bounded operand is one link,
   * `0 - operand`, that reduces its exact value into the operand's bounds,
   * which 2.1 found (`Evaluated.operation`); null where it has none
   */
  private boundedNegation(
    expr: TExpressionOf<"unary">,
  ): IPlannedLinkReduction | null {
    const typing = this.state.typingContext();
    const evaluated = Evaluated.operation(expr, typing);
    const bounds = evaluated.overflowBounds;
    if (bounds === null) return null;
    const cnxType = evaluated.type?.typeName ?? null;
    invariant(
      cnxType !== null && evaluated.overflow !== null,
      `a negation with bounds runs at an integer type (line ${expr.span.line})`,
    );
    const declaredAt = BindingSite.ofOperands([expr.operand], typing);
    const [reduction] = BoundsNarrowing.ofLinks(
      ["-"],
      evaluated.overflow,
      bounds,
      cnxType,
      typing.program,
      declaredAt ?? "its-position",
    );
    return reduction;
  }

  /**
   * ADR-044 (#2418): a unary `-` is an operator of its own, so it saturates
   * or wraps where it stands, by its operand's modifier, as each operator of
   * a chain does (#1790). A `-` literal is a value, not an operation.
   */
  private overflowNegation(
    expr: TExpressionOf<"unary">,
  ): IPlannedOverflowHelper | null {
    if (expr.operator !== "-" || expr.operand.kind === "literal") return null;
    const typing = this.state.typingContext();
    const operandType = OperandTyper.typeOf(expr.operand, typing);
    if (operandType?.typeName == null || operandType.bitWidth === null) {
      return null;
    }
    const behavior = this.operationBehavior(expr);
    if (behavior === null) return null;
    return OverflowHelper.ofNegation(
      behavior,
      operandType.typeName,
      operandType.bitWidth,
      PlanTyping.constantValue(expr.operand, typing),
      this.state.debugMode,
    );
  }

  /** ADR-044: an overflow helper the file calls, and the C types it spells */
  private static useOverflowHelper(
    helper: IPlannedOverflowHelper,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): void {
    requirements.overflowHelper(helper);
    cTypes.add(helper.types.cType);
    cTypes.add(helper.types.widerType);
    const wide = helper.reduces?.wide ?? null;
    if (wide !== null) cTypes.add(wide.cType);
  }

  /** Every assignment in the file, in source order */
  private static assignmentSites(program: IProgramSyntax): IAssignmentSyntax[] {
    return program.members.flatMap((entry) =>
      StatementNodes.assignments(entry.declaration),
    );
  }

  /**
   * #1748, #2373, #2385: each `<-` that writes into the characters of a
   * `string<N>`, as `CharacterWrite` -- which 2.1's E0928, E0864 and
   * E0860/E0861 read -- decides it. `s[i]` is `s[i, 1]` (owner ruling,
   * 2026-11-05), so the span is all that is read, never its spelling.
   */
  private planCharacterWrites(
    program: IProgramSyntax,
    cTypes: Set<string>,
  ): ReadonlyMap<IAssignmentSyntax, IPlannedCharacterWrite> {
    const writes = new Map<IAssignmentSyntax, IPlannedCharacterWrite>();
    const typing = this.state.typingContext();
    for (const site of FilePlanner.assignmentSites(program)) {
      if (site.compound !== null) continue;
      const write = CharacterWrite.of(site.target, site.value, typing);
      const span = OperandTyper.characterSpan(site.target, typing);
      if (write === null || write === "other" || span === null) continue;
      let value: IPlannedCharacterWrite["value"];
      let count: number;
      if (write === "string") {
        const form = StringValueForm.of(site.value, typing);
        count = Math.min(span.count, this.characterCount(form, span.count));
        const staged =
          form.kind === "concat" || (form.kind !== "literal" && count > 1);
        value = { kind: "string", form, staged };
      } else {
        value = { kind: write };
        count = write === "character" ? 1 : span.count;
      }
      const offset = this.constantOf(span.start) ?? null;
      const startCType =
        offset === null && count > 1
          ? FilePlanner.startCTypeOf(span.start, typing)
          : null;
      if (startCType !== null) cTypes.add(startCType);
      writes.set(site, { value, count, offset, startCType });
    }
    return writes;
  }

  /** The C type a runtime span start is bound to: its own, as E0850 made it unsigned */
  private static startCTypeOf(
    start: TExpression,
    typing: ITypingContext,
  ): string | null {
    const typeName = OperandTyper.typeOf(start, typing)?.typeName ?? null;
    return typeName === null ? null : (TYPE_MAP[typeName] ?? null);
  }

  /** #2373: how many characters a string's form holds; E0864 made it fit */
  private characterCount(form: TStringValueForm, fallback: number): number {
    switch (form.kind) {
      case "literal":
        return StringUtils.literalLength(form.literal.written);
      case "substring": {
        const length = form.part.length;
        return length === null ? 1 : (this.constantOf(length) ?? fallback);
      }
      case "copy":
        return (
          OperandTyper.scalarStringCapacity(
            OperandTyper.typeOf(form.value, this.state.typingContext()),
          ) ?? fallback
        );
      case "concat":
        return fallback;
    }
  }

  /**
   * #1731: the capacity of each write of one whole `string<N>`, which is one
   * `cnx_string_copy` (#2207) whatever spells its target. ADR-045's copy,
   * recorded where it is decided. The typer's answer, asked as 2.1's E0715
   * asks it, so a `for` header cannot be handed a copy 2.1 did not see (#1731
   * review). The form of each value it copies in is decided here with it,
   * by `StringValueForm`, as 2.1's E0864 reads it (#1257). Whether the file
   * defines the helper, and the `uint32_t` it counts in, are decided here
   * too, as `planClamps` decides its helpers and their types.
   */
  private planStringCopies(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    characterWrites: ReadonlyMap<IAssignmentSyntax, IPlannedCharacterWrite>,
    cTypes: Set<string>,
  ): {
    readonly copies: ReadonlyMap<IAssignmentSyntax, number>;
    /** #2263: 2.2's lazy ternaries add the forms of their built arms */
    readonly forms: Map<TExpression, TStringValueForm>;
    readonly arguments: ReadonlyMap<TExpression, number>;
    readonly fields: ReadonlyMap<TExpression, number>;
    readonly returns: ReadonlyMap<TExpression, number>;
    readonly helper: boolean;
  } {
    const copies = new Map<IAssignmentSyntax, number>();
    const forms = new Map<TExpression, TStringValueForm>();
    const typing = this.state.typingContext();
    for (const site of FilePlanner.assignmentSites(program)) {
      const capacity = OperandTyper.stringCopyCapacity(site.target, typing);
      if (capacity === null) continue;
      AdrProvenance.record(
        "045",
        site.operatorSpan.line,
        "string-copy",
        BindingSite.ofChain(site.target, typing),
      );
      copies.set(site, capacity);
      forms.set(site.value, StringValueForm.of(site.value, typing));
    }
    // #2373: a string other than a literal is built apart before it is
    // written into a range, and its length counted in `uint32_t`
    for (const [site, write] of characterWrites) {
      if (write.value.kind !== "string" || !write.value.staged) continue;
      forms.set(site.value, write.value.form);
      cTypes.add("uint32_t");
    }
    FilePlanner.planStringInits(program, typing, forms);
    const returned = FilePlanner.planStringReturns(
      valuePositions,
      typing,
      forms,
    );
    const builtArguments = this.planStringArguments(
      valuePositions,
      typing,
      forms,
    );
    const fields = FilePlanner.planStringFields(
      program,
      valuePositions,
      typing,
      forms,
    );
    // #2207: every assignment ends in `cnx_string_copy`, a concatenation's
    // and a substring's after they are built apart (#1257), and so does a
    // declaration's copy; the helper counts in `uint32_t`
    const helper =
      copies.size > 0 ||
      returned.size > 0 ||
      fields.size > 0 ||
      [...forms.values()].some((f) => StringUtils.usesCopyHelper(f));
    if (helper) cTypes.add("uint32_t");
    return {
      copies,
      forms,
      arguments: builtArguments,
      fields,
      returns: returned,
      helper,
    };
  }

  /**
   * #2236: each struct initializer field in a function that writes a
   * `string<N>`, by the field's capacity. C has no initializer for a `char[]`
   * from a string, and C++ before C++20's GCC 11 takes no designated string
   * literal for one, so every one is copied in like any string. At file scope
   * only a literal reaches one (E0863), and it stays in the initializer.
   */
  /** #2240: each substring part's length, which E0922 has made constant */
  private planSubstringCounts(
    forms: ReadonlyMap<TExpression, TStringValueForm>,
  ): ReadonlyMap<TExpression, number> {
    const counts = new Map<TExpression, number>();
    for (const form of forms.values()) {
      const parts =
        form.kind === "concat"
          ? form.parts
          : form.kind === "substring"
            ? [form.part]
            : [];
      for (const part of parts) {
        if (part.kind !== "substring") continue;
        const count = part.length === null ? 1 : this.constantOf(part.length);
        invariant(
          count !== undefined,
          "2.1's E0922 rejects a substring length that is not a constant",
        );
        counts.set(part.chain, count);
      }
    }
    return counts;
  }

  /**
   * Each string literal a C++ struct initializer gives an array field, which
   * 2.3 writes as the literal's characters, its terminator included, by the
   * C type each character is cast to: null for a `char` element, which takes
   * a character as it is. GCC before 11 takes no string literal for an array
   * member in a C++ designated initializer ("C99 designator ... outside
   * aggregate initializer"), and the characters initialize the array alike.
   * A `string<N>` a function writes is copied in instead (#2236), since its
   * value need not be a literal; a literal stays in the initializer, so only
   * its spelling changes. One narrowed (ADR-044) is not written there at all.
   */
  private planCharacterListStrings(
    valuePositions: IValuePositions,
    copied: ReadonlyMap<TExpression, number>,
    narrowed: ReadonlyMap<TExpression, unknown>,
  ): ReadonlyMap<TExpression, string | null> {
    const strings = new Map<TExpression, string | null>();
    for (const [value, at] of valuePositions.sites) {
      if (!FilePlanner.isFieldValue(value, at.site)) continue;
      if (!ExpressionShape.isStringLiteral(value)) continue;
      if (copied.has(value) || narrowed.has(value)) continue;
      const position = ValuePositions.at(valuePositions.positions, value);
      if (position.typeText === null || position.listDepth > 0) continue;
      const isString =
        TypeCheckUtils.sizedStringCapacity(position.typeText) !== null;
      if (!isString && !position.isArray) continue;
      const element = TypeText.withoutDimensions(position.typeText)
        .replace(/\b(?:const|volatile)\b/g, "")
        .trim();
      strings.set(
        value,
        isString || element === "char"
          ? null
          : cTypeName(element, this.state.symbolTable),
      );
    }
    return strings;
  }

  /** Whether `value` is a struct initializer's field value itself */
  private static isFieldValue(
    value: TExpression,
    site: IValuePositions["sites"] extends ReadonlyMap<TExpression, infer S>
      ? S extends { readonly site: infer T }
        ? T
        : never
      : never,
  ): boolean {
    return (
      site.kind === "field" &&
      site.initializer.fields.some(
        (field) => field.name === site.field && field.value === value,
      )
    );
  }

  private static planStringFields(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    typing: ITypingContext,
    forms: Map<TExpression, TStringValueForm>,
  ): ReadonlyMap<TExpression, number> {
    const fields = new Map<TExpression, number>();
    const fileScope = VariableDeclarations.fileScopeValues(program);
    for (const { value, write, capacity } of StringWriteSites.of(
      valuePositions,
    )) {
      if (write !== "field" || fileScope.has(value)) continue;
      forms.set(value, StringValueForm.of(value, typing));
      fields.set(value, capacity);
    }
    return fields;
  }

  /**
   * #2239: a concatenation or a substring passed to a `string<N>` parameter,
   * by the parameter's capacity -- built apart like an assignment's, by the
   * same value form. One passed to a C `char*` parameter is built the same
   * way, at the sum of its parts' capacities, which 2.1's E0947 saw are
   * known, for the parameters `CStringArgument` names (#2348 review). Any
   * other argument is passed as it is written.
   */
  private planStringArguments(
    valuePositions: IValuePositions,
    typing: ITypingContext,
    forms: Map<TExpression, TStringValueForm>,
  ): ReadonlyMap<TExpression, number> {
    const built = new Map<TExpression, number>();
    for (const { value, write, capacity } of StringWriteSites.of(
      valuePositions,
    )) {
      if (write !== "argument") continue;
      const form = StringValueForm.of(value, typing);
      if (form.kind !== "concat" && form.kind !== "substring") continue;
      forms.set(value, form);
      built.set(value, capacity);
    }
    for (const [expression, site] of ArgumentSites.of(valuePositions.sites)) {
      if (built.has(expression)) continue;
      const passing = this.argumentPassing(site);
      if (
        passing.mode !== "c" ||
        !CStringArgument.isBuiltFor(
          passing.param === undefined
            ? undefined
            : {
                type: passing.param.baseType,
                isArray: passing.param.isArray,
                arrayDimensions: passing.param.arrayDimensions,
              },
          this.state.typingContext(),
        )
      ) {
        continue;
      }
      const form = StringValueForm.of(expression, typing);
      const capacity = StringValueForm.builtCapacity(
        form,
        typing,
        (length) => this.constantOf(length) ?? null,
      );
      if (capacity === null) continue;
      forms.set(expression, form);
      built.set(expression, capacity);
    }
    return built;
  }

  /**
   * #1731 sweep: a function's `string<N> t <- v` takes the form of `v` by the
   * rule an assignment's value does (#1257): a literal initializes the array,
   * and a copy, a concatenation and a substring are written into it. 2.1 has
   * rejected a value that is no string (E0923), so a copy's is a string: a
   * cnx one, or a C `char*` or `char[]`.
   */
  private static planStringInits(
    program: IProgramSyntax,
    typing: ITypingContext,
    forms: Map<TExpression, TStringValueForm>,
  ): void {
    for (const { declaration, site } of VariableDeclarations.ruled(program)) {
      const initializer = declaration.initializer;
      if (site !== "statement" || initializer === null) continue;
      if (declaration.type.kind !== "string") continue;
      if (declaration.type.capacity === null) continue;
      forms.set(initializer, StringValueForm.of(initializer, typing));
    }
  }

  /**
   * #1209: each value a `string<N>` function returns, which is written into
   * the caller's buffer as a declaration's initializer is -- copied whole or
   * built from its parts, by `cnx_string_copy` even when it is a literal --
   * at the capacity 2.1's E0864 checked it against.
   */
  private static planStringReturns(
    valuePositions: IValuePositions,
    typing: ITypingContext,
    forms: Map<TExpression, TStringValueForm>,
  ): ReadonlyMap<TExpression, number> {
    const returned = new Map<TExpression, number>();
    for (const { value, write, capacity } of StringWriteSites.of(
      valuePositions,
    )) {
      if (write !== "return") continue;
      forms.set(value, StringValueForm.of(value, typing));
      returned.set(value, capacity);
    }
    return returned;
  }

  /**
   * #1209: each value an array function returns, and the copy that writes it
   * into the caller's buffer -- the whole-array write an assignment plans,
   * from the position 2.1 checked it at (E0866). That position is a C
   * header's array typedef's too, whose spelling writes no size (#2491).
   */
  private planArrayReturns(
    valuePositions: IValuePositions,
  ): ReadonlyMap<TExpression, IPlannedWholeArrayWrite> {
    const planned = new Map<TExpression, IPlannedWholeArrayWrite>();
    for (const [value, at] of valuePositions.sites) {
      if (at.site.kind !== "return" || at.outer !== null) continue;
      const position = ValuePositions.at(valuePositions.positions, value);
      if (!position.isArray) continue;
      invariant(
        position.typeText !== null,
        "2.1 named the element type of every array a function returns",
      );
      planned.set(
        value,
        this.wholeArrayShape(
          position.typeText,
          at.destination?.cType ?? null,
          position.dimensions,
          value,
          false,
        ),
      );
    }
    return planned;
  }

  /**
   * ADR-044 (#2602): the temporary of its array's shape that each string a
   * bounded `u8` array is given fills, to be copied a character at a time,
   * each narrowed, where a declaration or a struct field takes it. An
   * assignment and a `return` plan their own whole-array write.
   */
  private planNarrowedStrings(
    narrowed: ReadonlyMap<TExpression, IPlannedBoundsNarrowing>,
    valuePositions: IValuePositions,
    typing: ITypingContext,
  ): ReadonlyMap<TExpression, IPlannedWholeArrayWrite> {
    const stores = Evaluated.boundedStores(typing);
    const planned = new Map<TExpression, IPlannedWholeArrayWrite>();
    for (const value of narrowed.keys()) {
      if (!ExpressionShape.isStringLiteral(value)) continue;
      const site = valuePositions.sites.get(value)?.site.kind;
      if (site !== "declaration" && site !== "field") continue;
      // The array the string is stored into, as 2.1 typed it
      const array = stores.get(value)?.destination;
      invariant(
        array !== undefined &&
          array.typeName !== null &&
          array.dimensions.length > 0,
        "2.1 gave a bounded array its string (E0866)",
      );
      planned.set(
        value,
        this.wholeArrayShape(
          array.typeName,
          array.cType,
          array.dimensions,
          value,
          false,
        ),
      );
    }
    return planned;
  }

  /**
   * #1782: each `<-` that writes a whole array -- 2.1's position for its
   * value says so, and 2.1 has checked that it is given what ADR-035 gives
   * one (E0866) with `<-` alone (E0857) -- and the element type and
   * dimensions its copy walks.
   */
  private planWholeArrayWrites(
    valuePositions: IValuePositions,
  ): ReadonlyMap<IAssignmentSyntax, IPlannedWholeArrayWrite> {
    const typing = this.state.typingContext();
    const planned = new Map<IAssignmentSyntax, IPlannedWholeArrayWrite>();
    for (const [value, at] of valuePositions.sites) {
      if (at.site.kind !== "assignment") continue;
      const site = at.site.assignment;
      const position = valuePositions.positions.get(value);
      const dimensions = position?.dimensions ?? [];
      if (site.value !== value || dimensions.length === 0) continue;
      const written = at.destination;
      const typeName = written?.typeName ?? null;
      invariant(
        written !== null && typeName !== null,
        "a whole array's element type is named",
      );
      invariant(
        ExpressionShape.givesWholeArray(value, typeName) ||
          OperandTyper.arrayArms(value, typing) !== null,
        "2.1 gave a whole array its list or an array (E0866)",
      );
      planned.set(
        site,
        this.wholeArrayShape(
          position?.typeText ?? typeName,
          written.cType,
          dimensions,
          value,
          FilePlanner.isVolatileTarget(
            OperandTyper.rootOfTarget(site.target, typing),
          ),
        ),
      );
    }
    return planned;
  }

  /**
   * #2157: each list (or a `u8` array's string) given for an array
   * parameter, and the temporary of the parameter's shape it is passed as.
   * 2.1's E0866 has counted it against the parameter.
   */
  private planWholeArrayArguments(
    valuePositions: IValuePositions,
    cTypes: Set<string>,
  ): ReadonlyMap<TExpression, IPlannedWholeArrayWrite> {
    const planned = new Map<TExpression, IPlannedWholeArrayWrite>();
    for (const [expression, at] of valuePositions.sites) {
      if (at.site.kind !== "argument") continue;
      const position = valuePositions.positions.get(expression);
      if (
        !position?.isArray ||
        position.dimensions.length === 0 ||
        position.typeText === null
      ) {
        continue;
      }
      const element = TypeText.withoutDimensions(position.typeText);
      if (!ExpressionShape.givesWholeArray(expression, element)) continue;
      // C has no name for the element of a typedef's array of a struct with
      // none, so the typedef is the element of what is written before it
      // (#1609)
      const typedef = at.destination?.arrayTypedef;
      const shape = this.wholeArrayShape(
        typedef?.name ?? position.typeText,
        null,
        ArrayTypedefShape.writtenBefore(position.dimensions, typedef),
        expression,
        false,
      );
      planned.set(expression, shape);
      cTypes.add(shape.elementCType);
    }
    return planned;
  }

  /**
   * #2110 (ADR-035): how many slots each fill-all fills, at every level of a
   * whole array's list -- a declaration's, an assignment target's, a field's
   * or a parameter's. A size that does not fold is absent: 2.1 rejects any
   * fill there but zero (#2196), which C's `{v}` already gives every slot.
   */
  /**
   * Each struct initializer built before its statement: a C++ class with a
   * constructor, or one whose field is a string copied in or narrowed.
   * Decided here, once, for render and for the lazy operands alike.
   */
  private static planBuiltStructInitializers(
    forms: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
    stringFields: ReadonlyMap<TExpression, number>,
    narrowedStrings: ReadonlyMap<TExpression, IPlannedWholeArrayWrite>,
  ): ReadonlySet<TExpressionOf<"structInitializer">> {
    return new Set(
      [...forms].flatMap(([initializer, form]) =>
        form === "cppClass" ||
        initializer.fields.some(
          (field) =>
            stringFields.has(field.value) || narrowedStrings.has(field.value),
        )
          ? [initializer]
          : [],
      ),
    );
  }

  /**
   * C only: each array initializer holding a struct value that is not a
   * brace, whose elements then name their indexes (`IFilePlan.indexedLists`)
   */
  private planIndexedLists(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    forms: ReadonlyMap<
      TExpressionOf<"structInitializer">,
      TStructInitializerForm
    >,
    built: ReadonlySet<TExpressionOf<"structInitializer">>,
  ): ReadonlySet<TExpressionOf<"arrayInitializer">> {
    const found = new Set<TExpressionOf<"arrayInitializer">>();
    if (this.state.cppMode) return found;
    const typing = this.state.typingContext();
    const isStructValue = (element: TExpression): boolean => {
      if (element.kind === "arrayInitializer") return false;
      if (element.kind === "structInitializer") {
        return forms.get(element) !== "designated" || built.has(element);
      }
      // A bitmap is an integer in C, though it is known among the structs
      const operand = OperandTyper.typeOf(element, typing);
      if (operand === null || operand.bitmapTypeName !== null) return false;
      return (
        operand.typeName !== null &&
        this.queries.isKnownStruct(operand.typeName)
      );
    };
    for (const expr of FilePlanner.writtenExpressions(program, unwritten)) {
      if (expr.kind !== "arrayInitializer") continue;
      const elements = expr.fill === null ? expr.elements : [expr.fill];
      if (elements.some(isStructValue)) found.add(expr);
    }
    return found;
  }

  private planFillSizes(
    valuePositions: IValuePositions,
  ): ReadonlyMap<TExpressionOf<"arrayInitializer">, number> {
    const found = new Map<TExpressionOf<"arrayInitializer">, number>();
    for (const [value, at] of valuePositions.positions) {
      if (value.kind !== "arrayInitializer" || at.listDepth > 0) continue;
      FilePlanner.fillSizesOf(value, FilePlanner.listSizes(at), 0, found);
    }
    return found;
  }

  /** The sizes a whole array's list fills, leading first; null: not folded */
  private static listSizes(at: IValuePosition): ReadonlyArray<number | null> {
    return at.dimensions.map((size) =>
      typeof size === "number" ? size : null,
    );
  }

  private static fillSizesOf(
    list: TExpressionOf<"arrayInitializer">,
    sizes: ReadonlyArray<number | null>,
    level: number,
    found: Map<TExpressionOf<"arrayInitializer">, number>,
  ): void {
    const size = sizes[level];
    if (list.fill !== null && typeof size === "number") found.set(list, size);
    for (const element of list.fill === null ? list.elements : [list.fill]) {
      if (element.kind === "arrayInitializer") {
        FilePlanner.fillSizesOf(element, sizes, level + 1, found);
      }
    }
  }

  /**
   * A target declared `volatile`, as an `atomic` one is too (ADR-049); a call
   * in its subscript is a side effect, not a qualifier
   */
  private static isVolatileTarget(binding: TValueBinding | null): boolean {
    return BoundDeclaration.of(binding)?.isVolatile === true;
  }

  /**
   * A whole array's shape from its position's type spelling, the one source
   * an assignment target and a parameter share; `cType` is a header's own
   * spelling of an unfixed-width element
   */
  private wholeArrayShape(
    typeText: string,
    cType: string | null,
    dimensions: ReadonlyArray<number | string>,
    value: TExpression,
    volatileTarget: boolean,
  ): IPlannedWholeArrayWrite {
    const element = TypeText.withoutDimensions(typeText);
    if (TypeCheckUtils.isSizedStringName(element)) {
      const capacity = Number(element.slice("string<".length, -1));
      return {
        elementCType: "char",
        dimensions: CArrayDimensions.of(dimensions, capacity),
        fromList: value.kind === "arrayInitializer",
        fromArray: ExpressionShape.isArrayValue(value),
        groupedSource: ExpressionShape.isOperatorResult(value),
        volatileTarget,
      };
    }
    return {
      elementCType: cType ?? cTypeName(element, this.state.symbolTable),
      dimensions,
      fromList: value.kind === "arrayInitializer",
      fromArray: ExpressionShape.isArrayValue(value),
      groupedSource: ExpressionShape.isOperatorResult(value),
      volatileTarget,
    };
  }

  /**
   * #1081: how a slice write reads its source, and the C types its source
   * temps write. 2.1 has checked the geometry, so offset and length fold.
   */
  private planSliceSource(
    site: IAssignmentSyntax,
    lengthValue: number,
    elementBytes: number,
    sliceSources: Map<IAssignmentSyntax, IPlannedSliceSource>,
    cTypes: Set<string>,
  ): void {
    const parts = AssignmentTarget.parts(site.target);
    const value = site.value;
    const hasValue = value.kind !== "missing";
    const source = SliceSource.of(
      {
        hasValue,
        valueExpressionType: () => this.directTypeOf(value),
        valueIntegerType: () => this.integerTypeOf(value),
        foldValue: () => this.tryEvaluateConstant(value),
      },
      parts.identifier ?? "",
      lengthValue,
    );
    sliceSources.set(site, source);
    for (const cType of [source.cType, source.unsignedCType]) {
      if (cType !== null) cTypes.add(cType);
    }
    const elementCount = lengthValue / elementBytes;
    if (
      SliceSource.materializes(source, elementCount) &&
      !SliceSource.splits(source)
    ) {
      cTypes.add(SliceSource.tempTypeOf(source, lengthValue));
    }
  }

  /**
   * ADR-034 (#2583): how a read of a bitmap field typed by an enum is written,
   * or null when `step` reads no such field. Every such read passes through
   * the clamp helper, to the enum's nearest member, which this requires.
   */
  private planEnumFieldRead(
    step: IChainStep,
    requirements: PlannedRequirements,
  ): TPlannedNarrowing | null {
    const symbols = this.state.symbols;
    if (symbols === null) return null;
    const typed = step.enumField;
    // A length reads none of the field's bits
    if (typed === null || typed.use === "length") return null;
    const enumType = typed.enumType;
    const range = symbols.enumValueRanges.get(enumType);
    invariant(
      range !== undefined,
      `1.3 settled the values of enum '${enumType}'`,
    );
    // One read path whatever the fit (ADR-034): the clamp is the call the
    // enum's conversion takes as its operand
    return {
      kind: "enum",
      cType: enumType,
      runs: requirements.noteEnumClamp(enumType, range.runs),
      length: range.tableLength,
      asEnum: typed.use === "value",
    };
  }

  /**
   * ADR-034 (#2583): a parenthesized enum-typed bitmap field read is planned
   * by how the outer chain uses it -- a bit read is indexed out of the
   * clamped value. The inner expression's own plan reads the field whole, so
   * this replaces its field step's narrowing with the grouped use.
   */
  private planGroupedEnumFieldRead(
    expression: TExpressionOf<"postfix">,
    fieldUse: IEnumFieldUse,
    typing: ITypingContext,
    narrowings: Map<TExpression, Map<number, TPlannedNarrowing>>,
    requirements: PlannedRequirements,
  ): void {
    if (expression.primary.kind !== "parenthesized") return;
    const inner = ExpressionShape.unparenthesized(expression.primary);
    if (inner.kind !== "postfix") return;
    const steps = OperandTyper.chainOf(inner, typing).steps;
    const index = steps.length - 1;
    const fieldStep = steps[index];
    if (fieldStep === undefined) return;
    const read = this.planEnumFieldRead(
      { ...fieldStep, enumField: fieldUse },
      requirements,
    );
    if (read === null) return;
    const planned = narrowings.get(inner) ?? new Map();
    planned.set(index, read);
    narrowings.set(inner, planned);
  }

  /**
   * MISRA 10.3: how 2.3 writes each value C promotes to `int` -- a bit read, a
   * bitmap field read or a character literal -- against the type 2.2 planned
   * for the value it sits in, keyed by its typer step; and the C types of the
   * casts
   */
  private planNarrowings(
    expectedTypes: ReadonlyMap<TExpression, IPlannedExpectedType>,
    positions: ReadonlyMap<TExpression, IValuePosition>,
    cTypes: Set<string>,
    written: readonly TExpression[],
    sites: IValuePositions["sites"],
    requirements: PlannedRequirements,
  ): ReadonlyMap<TExpression, ReadonlyMap<number, TPlannedNarrowing>> {
    const typing = this.state.typingContext();
    const bitmapFields = this.state.symbols?.bitmapFields;
    const promotedSources = (node: TExpression): Array<[number, string]> => {
      if (node.kind === "literal")
        return node.text.startsWith("'") ? [[0, "int"]] : [];
      if (node.kind !== "postfix") return [];
      const steps = OperandTyper.chainOf(node, typing).steps;
      return steps.flatMap((step, index): Array<[number, string]> => {
        // #2583: a subscript of a field typed by an enum indexes the clamp
        // helper's `uint32_t` result, not the enum
        const ofEnumField =
          steps[index - 1]?.enumField != null || step.beforeEnumField != null;
        const from = ofEnumField ? "u32" : (step.before?.typeName ?? null);
        if (step.subscript === "bit_range") {
          // A float's bits are read through a union's integer member, which
          // is not promoted (ADR-007)
          return from === null || FloatBits.typeOf(step) !== null
            ? []
            : [[index, NarrowingCastHelper.getPromotedType(from)]];
        }
        // A field's bits (#2251) are read off the field, which is promoted
        // only where it is the value
        return step.subscript === null &&
          step.property === null &&
          index === steps.length - 1 &&
          from !== null &&
          bitmapFields?.has(from)
          ? [[index, "int"]]
          : [];
      });
    };
    // A cast is its operand's conversion, written, so `(u8)'A'` is cast once:
    // nothing standing in the cast's own position is narrowed to the type the
    // cast stands in. A value with a position of its own -- a call's argument
    // -- lands in that position, and is narrowed there
    const underCast = new Set<TExpression>();
    const markUnder = (
      node: TExpression,
      at: IValuePosition | undefined,
    ): void => {
      if (positions.get(node) !== at) return;
      underCast.add(node);
      ExpressionChildren.of(node).forEach((child) => markUnder(child, at));
    };
    for (const value of expectedTypes.keys()) {
      if (value.kind === "cast") markUnder(value.operand, positions.get(value));
    }
    const narrowings = new Map<TExpression, Map<number, TPlannedNarrowing>>();
    for (const [value, planned] of expectedTypes) {
      const target = planned.type;
      if (target === null || underCast.has(value)) continue;
      const visit = (node: TExpression): void => {
        if (node !== value && expectedTypes.has(node)) return;
        if (node.kind === "cast") return;
        for (const [index, source] of promotedSources(node)) {
          const narrowing = NarrowingCastHelper.narrowingOf(source, target);
          if (narrowing === null) continue;
          const steps = narrowings.get(node) ?? new Map();
          steps.set(index, narrowing);
          narrowings.set(node, steps);
          if (narrowing.kind === "cast") cTypes.add(narrowing.cType);
        }
        ExpressionChildren.of(node).forEach(visit);
      };
      visit(value);
    }
    // ADR-034 (#2583): a field typed by an enum is read as the enum whatever
    // the read is written against, a cast's operand included, so this
    // replaces a narrowing the read was given above. It is the field's step
    // that is read, wherever it stands in the chain: in `s.MODE[0]` the bit
    // is indexed out of the enum, so out of the clamped value. A write of it
    // reads nothing: the reads are 2.1's (`ProgramAccesses.reads`).
    const groupedReads: Array<{
      readonly expression: TExpressionOf<"postfix">;
      readonly fieldUse: IEnumFieldUse;
    }> = [];
    for (const expression of written) {
      if (
        expression.kind !== "postfix" ||
        sites.get(expression)?.site.kind === "target"
      ) {
        continue;
      }
      const chain = OperandTyper.chainOf(expression, typing);
      chain.steps.forEach((step, index) => {
        const read = this.planEnumFieldRead(step, requirements);
        if (read === null) return;
        const planned = narrowings.get(expression) ?? new Map();
        planned.set(index, read);
        narrowings.set(expression, planned);
      });
      const fieldUse = chain.steps[0]?.beforeEnumField ?? null;
      if (fieldUse !== null) groupedReads.push({ expression, fieldUse });
    }
    // A grouped field read is planned as the outer chain uses it, not as the
    // parenthesized inner expression alone reads it.
    for (const { expression, fieldUse } of groupedReads) {
      this.planGroupedEnumFieldRead(
        expression,
        fieldUse,
        typing,
        narrowings,
        requirements,
      );
    }
    for (const expression of written) {
      const read =
        expression.kind === "postfix" || expression.kind === "literal";
      if (read && !narrowings.has(expression)) {
        narrowings.set(expression, new Map());
      }
    }
    return narrowings;
  }

  /**
   * ADR-034 (#2583): each value known only at run time 2.1 found written to
   * a whole bitmap, or each compound assignment's result, clamped field by
   * field to each enum-typed field's nearest member (ADR-034). A field
   * whose enum has no gap, runs from 0 and fills it needs no clamp, and a
   * bitmap with no other is written as is.
   */
  private planBitmapClamps<TWrite>(
    clamped: ReadonlyMap<TWrite, string>,
    requirements: PlannedRequirements,
  ): ReadonlyMap<TWrite, IPlannedBitmapClamp> {
    const planned = new Map<TWrite, IPlannedBitmapClamp>();
    for (const [write, bitmap] of clamped) {
      const clamp = this.bitmapClampOf(bitmap, requirements);
      if (clamp !== null) planned.set(write, clamp);
    }
    return planned;
  }

  /** The clamp a value written whole to `bitmap` passes through, or null */
  private bitmapClampOf(
    bitmap: string,
    requirements: PlannedRequirements,
  ): IPlannedBitmapClamp | null {
    const symbols = this.state.symbols;
    if (symbols === null) return null;
    const fields = [...(symbols.bitmapFields.get(bitmap) ?? new Map())]
      .map(([, field]) => field)
      .filter((field) => field.enumType != null)
      .sort((a, b) => a.offset - b.offset)
      .flatMap((field) => {
        const enumType = field.enumType ?? "";
        const range = symbols.enumValueRanges.get(enumType);
        invariant(
          range !== undefined,
          `1.3 settled the values of enum '${enumType}'`,
        );
        const full = 2 ** field.width - 1;
        // Every pattern the field can hold is a member
        if (
          range.runs.length === 1 &&
          range.lowest === 0 &&
          range.highest >= full
        ) {
          return [];
        }
        return [
          {
            mask: BitUtils.maskHex(field.width),
            offset: `${field.offset}U`,
            runs: requirements.noteEnumClamp(enumType, range.runs),
            length: `${range.tableLength}U`,
          },
        ];
      });
    if (fields.length === 0) return null;
    const width = this.bitmapWidthOf(bitmap);
    // The backing type named as the cnx type the helper is named by: a
    // `bitmap24` is a `uint32_t`, so a `u32`
    const backing = Object.keys(TYPE_MAP).find(
      (name) => TYPE_MAP[name] === width.cType,
    );
    invariant(
      backing !== undefined,
      `bitmap '${bitmap}' is backed by an unsigned integer`,
    );
    requirements.noteEnumFieldClamp(backing);
    return {
      ...width,
      helper: ReservedCnxName.enumFieldClampHelper(backing),
      fields,
    };
  }

  /** ADR-034: the width in bits 1.3 collected for `bitmap` */
  private bitmapBitsOf(bitmap: string): number {
    const bitWidth = this.state.symbols?.bitmapBitWidth.get(bitmap);
    invariant(
      bitWidth !== undefined,
      `1.3 collected a width for bitmap '${bitmap}'`,
    );
    return bitWidth;
  }

  /** ADR-034: the width 1.3 collected for `bitmap`, and its backing type */
  private bitmapWidthOf(bitmap: string): IPlannedBitmapWidth {
    const cType = this.state.symbols?.bitmapBackingType.get(bitmap);
    invariant(
      cType !== undefined,
      `1.3 collected a backing type for bitmap '${bitmap}'`,
    );
    return {
      cType,
      widthMask: BitmapWidthMask.of(this.bitmapBitsOf(bitmap), cType),
    };
  }

  /**
   * ADR-034: every whole-bitmap operation 2.1 decided that 2.3 writes, each
   * at its bitmap's width, one operation at a time: each binary level,
   * every link of it, each `~`, and each compound assignment. `planClamps`
   * plans the ADR-044 helper a `+`, `-` or `*` of one saturates through
   * (`saturatesAt`); every other operator is computed in `computedType` and
   * reduced to the width.
   */
  private planWholeBitmapOperations(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    decided: IWholeBitmapOperations,
    cTypes: Set<string>,
  ): {
    readonly operations: ReadonlyMap<TExpression, IPlannedBitmapOperation>;
    readonly compounds: ReadonlyMap<IAssignmentSyntax, IPlannedBitmapOperation>;
  } {
    const at = (
      bitmap: string,
      operation: TExpression,
    ): IPlannedBitmapOperation => {
      const computed = decided.computed.get(operation);
      invariant(
        computed !== undefined,
        "2.1 decided the computed type of every whole-bitmap operation",
      );
      const width = this.bitmapWidthOf(bitmap);
      const computedType = WholeBitmapOperation.computedCType(computed.bits);
      cTypes.add(width.cType);
      cTypes.add(computedType);
      return {
        ...width,
        computedType,
        converted: computed.converted,
        saturatesAt: computed.operandsFit.map((fits) =>
          fits ? this.bitmapBitsOf(bitmap) : null,
        ),
      };
    };
    const operations = new Map<TExpression, IPlannedBitmapOperation>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      const bitmap = decided.operations.get(expression);
      if (bitmap === undefined) continue;
      operations.set(expression, at(bitmap, expression));
    }
    const compounds = new Map<IAssignmentSyntax, IPlannedBitmapOperation>();
    for (const site of FilePlanner.assignmentSites(program)) {
      const bitmap = decided.compounds.get(site);
      // A compound's operation is its value (ADR-024)
      if (bitmap !== undefined) compounds.set(site, at(bitmap, site.value));
    }
    return { operations, compounds };
  }

  /**
   * MISRA 10.1: each written `~` of an unsigned operand, and the C type 2.3
   * casts it back to (`~` promotes a narrow operand to `int`)
   */
  private planComplementCasts(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
  ): ReadonlyMap<TExpressionOf<"unary">, string> {
    const casts = new Map<TExpressionOf<"unary">, string>();
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (expression.kind !== "unary" || expression.operator !== "~") continue;
      const operandType = this.directTypeOf(expression.operand);
      if (operandType !== null && TypeCheckUtils.isUnsigned(operandType)) {
        casts.set(expression, TYPE_MAP[operandType] ?? operandType);
      }
    }
    return casts;
  }

  /**
   * #1927: every C type the file's text uses, from which 2.2 decides
   * `<stdint.h>`, `<stdbool.h>` and `<stddef.h>` (`CTypeIncludes`): each
   * written type, each `true`/`false`, each bitmap's backing type (and that
   * of each bitmap whose field the file writes), and the C types of the forms
   * 2.2 already chose (`decided`).
   */
  private planCTypes(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    types: ReadonlyMap<TTypeSyntax, IPlannedType>,
    bitmapFieldWrites: ReadonlyMap<
      IAssignmentSyntax,
      IBitmapFieldTarget | null
    >,
    decided: Iterable<string>,
    headerDeclares: ReadonlySet<string>,
  ): ReadonlySet<string> {
    const cTypes = new Set<string>(decided);
    for (const plan of types.values()) cTypes.add(this.cTypeOf(plan));
    for (const expression of FilePlanner.writtenExpressions(
      program,
      unwritten,
    )) {
      if (
        expression.kind === "literal" &&
        (expression.text === "true" || expression.text === "false")
      ) {
        cTypes.add("bool");
      }
    }
    // The typedef is generated even where the header owns it (#369/#1164)
    for (const entry of program.declarations) {
      if (entry.declaration.kind !== "bitmap") continue;
      const backing = this.state.symbols?.bitmapBackingType.get(
        entry.declaration.name,
      );
      if (backing !== undefined) cTypes.add(backing);
    }
    this.planBitmapWriteCTypes(bitmapFieldWrites, cTypes);
    this.planHeaderTextCTypes(cTypes, headerDeclares);
    return cTypes;
  }

  /**
   * #1300: a type the header does not define is written into the `.c` as the
   * header's text (a scope's private struct, enum or bitmap), so the `.c`
   * spells every type that text names
   */
  private planHeaderTextCTypes(
    cTypes: Set<string>,
    headerDeclares: ReadonlySet<string>,
  ): void {
    const { symbolTable, sourcePath } = this.state;
    if (sourcePath === null) return;
    const inSource = symbolTable
      .getTSymbolsByFile(sourcePath)
      .filter((symbol) => !headerDeclares.has(symbol.fullyQualifiedCName));
    for (const named of HeaderTypeNames.collect(
      inSource.filter(
        (symbol) => symbol.kind === "struct" || symbol.kind === "bitmap",
      ),
    )) {
      cTypes.add(headerCType(named));
    }
  }

  /**
   * The backing type of each bitmap whose field the file writes: 2.3 casts
   * the write to it, and the bitmap may be another file's (a register
   * member's type included)
   */
  private planBitmapWriteCTypes(
    bitmapFieldWrites: ReadonlyMap<
      IAssignmentSyntax,
      IBitmapFieldTarget | null
    >,
    cTypes: Set<string>,
  ): void {
    const symbols = this.state.symbols!;
    for (const field of bitmapFieldWrites.values()) {
      const backing = field
        ? symbols.bitmapBackingType.get(field.bitmapType)
        : undefined;
      if (backing !== undefined) cTypes.add(backing);
    }
  }

  /**
   * ADR-034: the bitmap field each assignment writes -- its target's final
   * step, as the typer typed the chain, whatever spells its prefix (#1749).
   * The one decision the classifier routes on, the handler writes, the
   * backing type is planned from and an atomic owner is found by.
   */
  private planBitmapFieldWrites(
    program: IProgramSyntax,
  ): ReadonlyMap<IAssignmentSyntax, IBitmapFieldTarget | null> {
    const bitmapFields = this.state.symbols!.bitmapFields;
    const writes = new Map<IAssignmentSyntax, IBitmapFieldTarget | null>();
    for (const entry of program.members) {
      for (const site of StatementNodes.assignments(entry.declaration)) {
        writes.set(
          site,
          BitmapFieldStep.fieldOf(
            this.targetDeclaration(site.target).last,
            bitmapFields,
          ),
        );
      }
    }
    return writes;
  }

  /**
   * #2483: what each `<-` bit write knows of its value's bits, so the write
   * masks them once: a bit range no wider than the target is read unmasked
   * and masked by the write at its own width, and an integer literal the
   * target holds is written as it is. Not for an atomic write, which holds
   * the value in a temporary of the value's type, a float's bits, or a
   * write-only register member's single access, which stores it unmasked --
   * save an atomic write of a field typed by an enum, whose temporary is the
   * enum and is converted where it is masked (#2583).
   */
  private planBitWriteValues(
    program: IProgramSyntax,
    widths: ReadonlyMap<TExpression, number>,
    bitmapFieldWrites: ReadonlyMap<
      IAssignmentSyntax,
      IBitmapFieldTarget | null
    >,
    atomicForms: ReadonlyMap<IAssignmentSyntax, IPlannedAtomic | null>,
    floatBitWrites: ReadonlyMap<TExpression, IPlannedFloatBits | null>,
    registerAccesses: ReadonlyMap<IAssignmentSyntax, IPlannedRegisterAccess>,
  ): {
    values: ReadonlyMap<IAssignmentSyntax, TPlannedBitValue>;
    ranges: ReadonlySet<TPostfixOpSyntax>;
  } {
    const values = new Map<IAssignmentSyntax, TPlannedBitValue>();
    const ranges = new Set<TPostfixOpSyntax>();
    for (const entry of program.members) {
      for (const site of StatementNodes.assignments(entry.declaration)) {
        const field = bitmapFieldWrites.get(site) ?? null;
        const atomic = (atomicForms.get(site) ?? null) !== null;
        if (
          site.compound !== null ||
          (atomic && !FilePlanner.enumTyped(field)) ||
          (floatBitWrites.get(site.target) ?? null) !== null ||
          registerAccesses.has(site)
        ) {
          continue;
        }
        const value = this.plannedBitValue(site, field, atomic, widths);
        if (value === null) continue;
        values.set(site, value);
        if (value.kind === "range") ranges.add(value.op);
      }
    }
    return { values, ranges };
  }

  /**
   * ADR-044 (#2602): each write of part of a bounded place -- a bit range of
   * a bounded integer, a slice of a bounded array -- with the narrowing of
   * what it stores (`BoundsNarrowing.ofPartialWrite`). A bitmap field's bits
   * are the bitmap's, which takes no bounds of its own.
   */
  private planBoundedPartialWrites(
    program: IProgramSyntax,
    use: (helper: IPlannedOverflowHelper) => void,
  ): ReadonlyMap<IAssignmentSyntax, IPlannedBoundsNarrowing> {
    const typing = this.state.typingContext();
    const planned = new Map<IAssignmentSyntax, IPlannedBoundsNarrowing>();
    for (const entry of program.members) {
      for (const site of StatementNodes.assignments(entry.declaration)) {
        const last = OperandTyper.chainOf(site.target, typing).steps.at(-1);
        if (
          last === undefined ||
          last.fieldBits !== null ||
          (last.subscript !== "bit_range" && last.subscript !== "array_slice")
        ) {
          continue;
        }
        const narrowing = BoundsNarrowing.ofPartialWrite(last.before, typing);
        if (narrowing === null) continue;
        use(narrowing.helper);
        planned.set(site, narrowing);
      }
    }
    return planned;
  }

  /** What a `<-` bit write knows of the bits it stores, or null (#2483) */
  private plannedBitValue(
    site: IAssignmentSyntax,
    field: IBitmapFieldTarget | null,
    atomic: boolean,
    widths: ReadonlyMap<TExpression, number>,
  ): TPlannedBitValue | null {
    const width = this.bitWriteWidth(site.target, field, widths);
    if (width === null) return null;
    if (!FilePlanner.enumTyped(field)) return this.bitWriteValue(site, width);
    // An atomic write holds its value in `__operand`, of the enum's type
    // (`planAtomicWrite`), which the write converts as any other enum value
    return atomic ? { kind: "enum" } : this.enumFieldWriteValue(site);
  }

  /** ADR-034 (#2583): a field typed by an enum, which 2.1 settled is one */
  private static enumTyped(field: IBitmapFieldTarget | null): boolean {
    return field !== null && field.layout.enumType !== null;
  }

  /** The bits a multi-bit write stores, when constant; null for any other write */
  private bitWriteWidth(
    target: TExpression,
    field: IBitmapFieldTarget | null,
    widths: ReadonlyMap<TExpression, number>,
  ): number | null {
    const last = this.targetDeclaration(target).last;
    if (BitmapFieldStep.writesOneBit(last, field)) return null;
    // The field's width, or the range's as 2.1 folded it once and stored
    // (third review of #2604)
    return SubscriptWidth.written(
      field,
      AssignmentTarget.parts(target).ops.at(-1),
      widths,
    );
  }

  /**
   * ADR-034 (#2583): a write of a field typed by an enum is the integer
   * write -- a member as its number, which E0951 made fit, and any other
   * value of the enum converted before it is masked. A member is folded as
   * every bit write folds (`foldWrittenValue`): a value that reads a local is
   * written as it is, so the local keeps its reader (#2705)
   */
  private enumFieldWriteValue(site: IAssignmentSyntax): TPlannedBitValue {
    const folded = this.foldWrittenValue(site.value);
    return folded === undefined
      ? { kind: "enum" }
      : { kind: "enumMember", value: folded };
  }

  /** What a bit write of `width` bits knows of its value's bits (#2483) */
  private bitWriteValue(
    site: IAssignmentSyntax,
    width: number,
  ): TPlannedBitValue | null {
    const value = site.value;
    if (value.kind === "literal") {
      // An unsuffixed integer literal, written with its `U` (MISRA 7.2)
      if (!/^(0x[0-9a-f_]+|0b[01_]+|\d[\d_]*)$/i.test(value.text)) return null;
      const folded = this.constantOf(value);
      return folded !== undefined && folded >= 0 && folded < 2 ** width
        ? { kind: "fits" }
        : null;
    }
    if (value.kind !== "postfix") return null;
    const op = value.ops.at(-1);
    const step = OperandTyper.chainOf(
      value,
      this.state.typingContext(),
    ).steps.at(-1);
    if (
      op?.kind !== "subscript" ||
      step?.subscript !== "bit_range" ||
      FloatBits.typeOf(step) !== null
    ) {
      return null;
    }
    const bits = this.constantOf(op.length);
    return bits !== undefined && bits <= width
      ? { kind: "range", op, width: bits }
      : null;
  }

  /**
   * ADR-049/050: the form of each atomic read-modify-write, and what the
   * file's masked regions and LDREX/STREX loops need. Required in the order
   * 2.3 writes them, a `critical` block after the statements inside it, so
   * the #1143 report lists their sites as before (#1991).
   */
  private planInterruptSafety(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    bitmapFieldWrites: ReadonlyMap<
      IAssignmentSyntax,
      IBitmapFieldTarget | null
    >,
    floatBitWrites: ReadonlyMap<TExpression, IPlannedFloatBits | null>,
    compoundOverflows: ReadonlyMap<
      IAssignmentSyntax,
      IPlannedOverflowHelper | null
    >,
    wholeBitmapCompounds: ReadonlyMap<
      IAssignmentSyntax,
      IPlannedBitmapOperation
    >,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): ReadonlyMap<IAssignmentSyntax, IPlannedAtomic | null> {
    const forms = new Map<IAssignmentSyntax, IPlannedAtomic | null>();
    const visit = (statements: readonly TStatement[]): void => {
      for (const statement of statements) {
        visit(StatementChildren.of(statement));
        if (statement.kind === "critical") {
          requirements.require("irq_wrappers", statement.span.line);
          // The saved mask's type (#1927)
          cTypes.add(PRIMASK_C_TYPE);
        }
      }
    };
    for (const entry of program.members) {
      visit(StatementNodes.roots(entry.declaration));
      for (const site of StatementNodes.assignments(entry.declaration)) {
        const atomic = this.atomicFormOf(
          site,
          ValuePositions.assignedTo(valuePositions.sites, site),
          bitmapFieldWrites.get(site) ?? null,
          (floatBitWrites.get(site.target) ?? null) !== null,
          FilePlanner.compoundOperandCType(
            compoundOverflows.get(site) ?? null,
            wholeBitmapCompounds.get(site),
          ),
        );
        forms.set(site, atomic);
        if (atomic !== null) {
          FilePlanner.requireAtomicForm(atomic, site, cTypes, requirements);
        }
      }
    }
    return forms;
  }

  /** What the atomic write `atomic` at `site` needs emitted for its form */
  private static requireAtomicForm(
    atomic: IPlannedAtomic,
    site: IAssignmentSyntax,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): void {
    if (atomic.form !== "interrupt-mask") {
      // A retry loop holds the written value in `__operand` (#1807)
      cTypes.add(atomic.operandCType);
      cTypes.add(atomic.cType);
    }
    if (atomic.form === "ldrex-strex") {
      requirements.require("cmsis");
      requirements.noteLdrexStrexLoop();
    } else if (
      atomic.form === "compare-exchange" ||
      atomic.form === "compare-exchange-libatomic"
    ) {
      requirements.noteCompareExchangeLoop(
        atomic.form === "compare-exchange-libatomic",
      );
      if (atomic.whole) {
        requirements.noteWideAtomicStore(site.target.span.line);
      }
    } else {
      requirements.require("irq_wrappers");
      cTypes.add(PRIMASK_C_TYPE);
    }
  }

  /**
   * ADR-029: each function 2.1 found landing where its C type spells a
   * number another way than the place's, and the function 2.3 writes in its
   * place: the one 2.1 described, in the C that defines it. That is the C
   * that holds the value, where no other C of the run names the function: a
   * later part of a scope is written into the scope's home, whose C declares
   * what the part's functions call. One that several name is defined by its
   * home alone (`ForwardingHomes`). The function repeats the place's types
   * as a header spells them, and casts to the called function's, so each
   * type of them a system header declares is one the defining file writes.
   */
  private planFunctionForwarders(
    forwarded: ReadonlyMap<TExpression, IFunctionForwarding>,
    scopeHomes: ReadonlyMap<string, string>,
    sharedHomes: ReadonlyMap<string, string>,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): ReadonlyMap<TExpression, IPlannedForwardingFunction> {
    const typing = this.state.typingContext();
    const homesByScopePath = HoldingFile.homesByScopePath(
      scopeHomes,
      typing.program,
    );
    const planned = new Map<TExpression, IPlannedForwardingFunction>();
    for (const [value, forwarding] of forwarded) {
      const holder = HoldingFile.of(
        value,
        typing.sourceFile,
        typing.program,
        homesByScopePath,
      );
      const home = sharedHomes.get(forwarding.name);
      const written = {
        ...forwarding,
        definedIn: home ?? holder,
        isShared: home !== undefined,
      };
      requirements.forwardingFunction(written);
      planned.set(value, written);
      if (written.definedIn !== holder) continue;
      for (const cType of ForwardingFunctionTypes.defined(forwarding)) {
        cTypes.add(cType);
      }
    }
    return planned;
  }

  /**
   * ADR-029: each name 2.1 found C++ to pick no function for, and the cast
   * that picks it. The cast spells the type of the place the name is held
   * to, so each type of it a system header declares is one the file writes.
   */
  private static planOverloadPicks(
    picked: ReadonlyMap<TExpression, string>,
    cTypes: Set<string>,
  ): ReadonlyMap<TExpression, string> {
    for (const pickedAs of picked.values()) {
      for (const cType of WrittenCTypes.of(pickedAs)) cTypes.add(cType);
    }
    return picked;
  }

  /**
   * ADR-049 Q2/Q4 (#1414): each read of a whole atomic value wider than the
   * target's word, and the helper 2.3 reads it through. A read is where a
   * chain names the value and then reads it: whole, or to take a bit, a bit
   * range or a bitmap field of it. An assignment's target is written, not
   * read (its read-modify-write is `planInterruptSafety`'s), and a property
   * reads nothing of the value (`.type_bit_length`).
   */
  private planAtomicLoads(
    program: IProgramSyntax,
    unwritten: IUnwrittenSyntax,
    argumentPlans: ReadonlyMap<TExpression, IPlannedArgument>,
    declaredByHeader: (cName: string) => boolean,
    scopeHomes: ReadonlyMap<string, string>,
    cTypes: Set<string>,
    requirements: PlannedRequirements,
  ): ReadonlyMap<TAtomicReadSite, IPlannedAtomicLoad> {
    const typing = this.state.typingContext();
    const expressions = FilePlanner.writtenExpressions(program, unwritten);
    const places = FilePlanner.assignmentSites(program).map(
      (write) => write.target,
    );
    const objectArguments = [...argumentPlans]
      .filter(([, planned]) => ArgumentForm.passesItsObject(planned))
      .map(([argument]) => argument);
    const skipped = FilePlanner.unreadExpressions(
      [...places, ...objectArguments],
      expressions,
    );
    // A helper reads its C type, so one for a type the final C itself
    // defines -- not a header, nor one it includes -- comes after that
    // definition. A later part's block is written in its scope's home, whose
    // C holds the scope's types from every part.
    const homesByScopePath = HoldingFile.homesByScopePath(
      scopeHomes,
      typing.program,
    );
    const loads = new Map<TAtomicReadSite, IPlannedAtomicLoad>();
    for (const expression of expressions) {
      if (skipped.has(expression)) continue;
      const targetFile = HoldingFile.of(
        expression,
        typing.sourceFile,
        typing.program,
        homesByScopePath,
      );
      for (const read of FilePlanner.valuesRead(expression, typing)) {
        const load = this.atomicLoadOf(
          read.value,
          typing,
          targetFile,
          declaredByHeader,
        );
        if (load === null) continue;
        loads.set(read.site, load);
        requirements.atomicLoad(load, read.site.span.line);
        cTypes.add(load.cType);
        // The saved mask's type (#1927)
        if (load.masked) cTypes.add(PRIMASK_C_TYPE);
        AdrProvenance.record(
          "049",
          read.site.span.line,
          undefined,
          BindingSite.ofChain(expression, typing),
        );
      }
    }
    return loads;
  }

  /**
   * The expressions that read no atomic value of their own: a place -- an
   * assignment's target, or an argument whose object the callee is handed --
   * and the name a chain starts with, which the chain reads
   */
  private static unreadExpressions(
    places: readonly TExpression[],
    expressions: readonly TExpression[],
  ): Set<TExpression> {
    return new Set<TExpression>([
      ...places,
      ...[...places, ...expressions].flatMap((expression) =>
        expression.kind === "postfix"
          ? [ExpressionShape.headOf(expression).primary]
          : [],
      ),
    ]);
  }

  /**
   * How `value` is read, when it is an atomic value wider than the target's
   * word (ADR-049 Q4), or null: its helper, which follows the definition of a
   * type in `definedHere`, the types the .c itself defines
   */
  private atomicLoadOf(
    value: IOperandType | null,
    typing: ITypingContext,
    targetFile: string,
    declaredByHeader: (cName: string) => boolean,
  ): IPlannedAtomicLoad | null {
    const access = AtomicOwner.ofValue(value, typing);
    const form = access === null ? null : this.wideAtomicForm(access);
    if (access === null || form === null) return null;
    const symbol = typing.program.symbolByCName(access.cType);
    const definedInFinalC =
      symbol !== undefined &&
      !declaredByHeader(access.cType) &&
      FilePlanner.typeWrittenTo(typing.program, symbol, targetFile);
    return {
      helper: ReservedCnxName.atomicLoadHelper(access.cType),
      cType: access.cType,
      masked: form === "interrupt-mask",
      follows: definedInFinalC ? access.cType : null,
      followsIn:
        definedInFinalC && symbol.sourceFile !== typing.sourceFile
          ? targetFile
          : null,
    };
  }

  /** Whether `symbol`'s definition is written into `targetFile`'s C */
  private static typeWrittenTo(
    program: IProgram,
    symbol: TSymbol,
    targetFile: string,
  ): boolean {
    if (
      symbol.kind !== "enum" &&
      symbol.kind !== "bitmap" &&
      symbol.kind !== "struct"
    ) {
      return false;
    }
    if (symbol.scopePath !== "") {
      return program.partsOfScope(symbol.scopePath)?.home === targetFile;
    }
    return symbol.sourceFile === targetFile;
  }

  /**
   * The values a name or a chain names and reads, each with where it names
   * it: a name; a chain's name, read by its first operation; and the value
   * after each operation, read by the next or by the chain's use. A
   * property's prefix is not read.
   */
  private static valuesRead(
    expression: TExpression,
    typing: ITypingContext,
  ): readonly {
    readonly site: TAtomicReadSite;
    readonly value: IOperandType | null;
  }[] {
    if (expression.kind === "identifier") {
      return [
        { site: expression, value: OperandTyper.typeOf(expression, typing) },
      ];
    }
    if (expression.kind !== "postfix") return [];
    const head = ExpressionShape.headOf(expression);
    const steps = OperandTyper.chainOf(expression, typing).steps;
    const offset = head.opsConsumed;
    const read = (next: number): boolean => steps[next]?.property == null;
    const values: { site: TAtomicReadSite; value: IOperandType | null }[] = [];
    if (head.primary.kind === "identifier" && offset === 0 && read(0)) {
      values.push({ site: head.primary, value: steps[0]?.before ?? null });
    }
    head.ops.forEach((op, i) => {
      const step = i - offset;
      if (!read(step + 1)) return;
      const value =
        step < 0
          ? (steps[0]?.before ?? OperandTyper.typeOf(expression, typing))
          : (steps[step]?.after ?? null);
      values.push({ site: op, value });
    });
    return values;
  }

  /**
   * ADR-049: a read-modify-write of a value declared `atomic` -- a compound
   * write to it, or a bit, a bit range or a bitmap field of it written with
   * `<-` (#2200) -- is an LDREX/STREX loop where the target and the type
   * allow one, otherwise the masked region, or a compare-exchange loop on a
   * target that cannot mask interrupts (#1789). `AtomicOwner` decides which
   * value is modified, from the typer, whatever spells it (#1179). Null when
   * the write is not atomic.
   */
  /**
   * The C type a compound write's operation takes its value in, where 2.2
   * decided one: an overflow helper's `b`, its type's wider type (#94), or
   * the type a whole-bitmap operation that calls none is computed in, to
   * which its value is converted (ADR-034). Null where the value keeps its
   * own type: a shift's count, a float, any other compound.
   */
  private static compoundOperandCType(
    helper: IPlannedOverflowHelper | null,
    atBitmap: IPlannedBitmapOperation | undefined,
  ): string | null {
    if (helper !== null) return helper.types.widerType;
    return atBitmap?.converted[1] === true ? atBitmap.computedType : null;
  }

  private atomicFormOf(
    site: IAssignmentSyntax,
    written: IOperandType | null,
    bitmapField: IBitmapFieldTarget | null,
    writesFloatBits: boolean,
    operandCType: string | null,
  ): IPlannedAtomic | null {
    const typing = this.state.typingContext();
    const access = AtomicOwner.ofWrite(site, written, typing, bitmapField);
    if (access === null) {
      return this.wholeStoreOf(site, written, bitmapField);
    }
    AdrProvenance.record(
      "049",
      site.target.span.line,
      undefined,
      BindingSite.ofChain(site.target, typing),
    );
    const target = this.state.targetDescription;
    const exclusive =
      target?.ldrex_strex === true ? ExclusiveAccess.of(access) : null;
    const form = FilePlanner.atomicFormFor(
      target,
      exclusive !== null,
      access.bits,
    );
    const planned = {
      ...access,
      form,
      exclusive: form === "ldrex-strex" ? exclusive : null,
      whole: false,
    };
    // A compound's C applies its operator to `e`, `t += e`
    const operand = WrittenOperand.of(site);
    const valueCType = AtomicOperandType.valueCTypeOf(
      OperandTyper.typeOf(operand, typing),
      this.tryEvaluateConstant(operand),
      access,
    );
    if (site.compound !== null) {
      return {
        ...planned,
        operandCType: AtomicOperandType.ofCompound(
          access,
          operandCType,
          valueCType,
        ),
      };
    }
    const step = this.targetDeclaration(site.target).last;
    // ADR-034 (#2583): a field typed by an enum holds the value as the enum,
    // converted where it is masked (`planBitWriteValues`)
    const enumType = bitmapField?.layout.enumType ?? null;
    return {
      ...planned,
      operandCType:
        enumType ??
        AtomicOperandType.ofBits(
          access,
          BitmapFieldStep.writesOneBit(step, bitmapField),
          writesFloatBits,
          valueCType,
        ),
    };
  }

  /**
   * ADR-049 Q4 (#1414): a plain `<-` of a whole atomic value is atomic where
   * the target's word cannot hold the value, in the form a read-modify-write
   * of it takes (`wideAtomicForm`): the value is held in its own type. Null
   * for any other store.
   */
  private wholeStoreOf(
    site: IAssignmentSyntax,
    written: IOperandType | null,
    bitmapField: IBitmapFieldTarget | null,
  ): IPlannedAtomic | null {
    const typing = this.state.typingContext();
    const access = AtomicOwner.ofStore(site, written, typing, bitmapField);
    const form = access === null ? null : this.wideAtomicForm(access);
    if (access === null || form === null) return null;
    AdrProvenance.record(
      "049",
      site.target.span.line,
      undefined,
      BindingSite.ofChain(site.target, typing),
    );
    return {
      ...access,
      form,
      exclusive: null,
      operandCType: access.cType,
      whole: true,
    };
  }

  /**
   * ADR-049 Q4 (#1414): how a load or a plain store of an atomic value is
   * made atomic -- the form a read-modify-write of it takes with no exclusive
   * access, since none is wider than the word -- or null where the target's
   * word holds the value, so the plain `volatile` access is one access
   */
  private wideAtomicForm(access: IAtomicAccess): TAtomicForm | null {
    const target = this.state.targetDescription;
    if (!FilePlanner.widerThanWord(target, access.bits)) return null;
    return FilePlanner.atomicFormFor(target, false, access.bits);
  }

  /**
   * #1789 review: a type wider than the target's `word_size` (ADR-049: the
   * widest naturally atomic access) has no native compare-exchange, so GCC
   * calls libatomic's `__atomic_*_N` for it (u64 on esp32).
   */
  private static widerThanWord(
    target: ITargetDescription | null,
    bits: number | null,
  ): boolean {
    return target !== null && bits !== null && bits > target.word_size;
  }

  /** The target's one answer to "how is a read-modify-write made atomic" */
  private static atomicFormFor(
    target: ITargetDescription | null,
    exclusive: boolean,
    bits: number | null,
  ): TAtomicForm {
    if (target?.ldrex_strex === true && exclusive) return "ldrex-strex";
    if (!ResolvedTarget.masksInterrupts(target)) {
      return FilePlanner.widerThanWord(target, bits)
        ? "compare-exchange-libatomic"
        : "compare-exchange";
    }
    return "interrupt-mask";
  }

  /**
   * The file's own header, which the `.c` includes first for extern "C"
   * linkage, or null when the file has no public interface.
   *
   * Issue #1164: this used to ask a second predicate that saw only scope
   * members, so a file exporting types, consts or top-level functions got a
   * header nothing included. The header capture reads the same answer, the
   * public interface `PlanOptions.of` decided (#1515).
   */
  private planSelfInclude(options: ICodeGeneratorOptions): string | null {
    if (!options.header.publicInterface.exists) {
      return null;
    }
    return options.selfInclude;
  }

  /**
   * Generate all declarations from the tree.
   */
  /**
   * What a declaration is, in the terms 2.2 Plan's ordering asks about.
   *
   * The parse tree stops here: `DeclarationPlan` takes kinds, not contexts,
   * so a pass outside the parse layer does not grow a dependency on ANTLR to
   * answer a question about order (#1317).
   */
  private static declarationKindOf(
    declaration: TDeclarationSyntax,
  ): TDeclarationKind {
    if (declaration.kind === "function") return "function";
    if (declaration.kind === "scope") return "scope";
    return "other";
  }

  /**
   * The file's emission questions, from 2.2's decisions above and the
   * requirements they raised, so the emission plan is built before 2.3
   * writes any of the file (#1991)
   */
  private planEmissionFacts(
    plan: Omit<IFilePlan, "emission" | "setup" | "header">,
    requirements: PlannedRequirements,
    selfIncludeAdded: boolean,
  ): IEmissionFacts {
    const existingIncludeTargets: string[] = [];
    if (plan.selfInclude !== null) {
      existingIncludeTargets.push(`"${plan.selfInclude}"`);
    }
    for (const line of plan.includeDirectives) {
      const target = UnwrittenIncludes.targetOf(line);
      if (target !== null) existingIncludeTargets.push(target);
    }
    return {
      cppMode: this.queries.isCppMode(),
      cTypes: plan.cTypes,
      needsString: requirements.requires("string"),
      needsCMSIS: requirements.requires("cmsis"),
      needsLimits: requirements.requires("limits"),
      needsStddef: requirements.requires("stddef"),
      needsFloatStaticAssert: requirements.requires("float_static_assert"),
      needsRegisterLayoutAssert: requirements.requires(
        "register_layout_assert",
      ),
      needsIrqWrappers: requirements.requires("irq_wrappers"),
      needsISR: requirements.requires("isr"),
      selfIncludeAdded,
      existingIncludeTargets,
      overflowHelpers: plan.overflowHelpers,
      stringCopyHelper: plan.stringCopyHelper,
      castHelpers: requirements.castHelpers,
      enumClampHelper: requirements.emitsEnumClampHelper,
      enumRunTables: requirements.enumRuns,
      enumFieldClampHelpers: requirements.enumFieldClamps,
      lengthHelpers: requirements.lengthHelpers,
      safeDivOps: requirements.safeDivisions,
      floatAssertSites: requirements.sitesOf("float_static_assert"),
      irqWrapperSites: requirements.sitesOf("irq_wrappers"),
      debugMode: this.state.debugMode,
      emittedDesignatedInitializer: [...plan.structInitializers.values()].some(
        (form) => form !== "cppClass",
      ),
      emittedCompoundLiteral: [...plan.structInitializers.values()].includes(
        "compound",
      ),
      emittedLdrexStrexLoop: requirements.emitsLdrexStrexLoop,
      ldrexStrexSites: requirements.sitesOf("ldrex_strex_loop"),
      emittedCompareExchangeLoop: requirements.emitsCompareExchangeLoop,
      compareExchangeSites: requirements.sitesOf("compare_exchange_loop"),
      emittedWideCompareExchangeLoop: requirements.emitsWideCompareExchangeLoop,
      wideCompareExchangeSites: requirements.sitesOf(
        "wide_compare_exchange_loop",
      ),
      atomicLoads: requirements.atomicLoads,
      forwardingFunctions: requirements.forwardingFunctions,
      wideAtomicLoadSites: requirements.sitesOf("wide_atomic_load"),
      emittedWideAtomicStore: requirements.emitsWideAtomicStore,
      wideAtomicStoreSites: requirements.sitesOf("wide_atomic_store"),
    };
  }

  /**
   * Extract the include target (`<header.h>` or `"header.h"`) from a line,
   * or null if the line is not a plain `#include` directive.
   */
  /**
   * ADR-010: Transform #include directives, converting .cnx to .h or .hpp
   * Delegates to IncludeGenerator
   * Issue #941: Now passes cppMode for .hpp extension in C++ mode
   * Issue #1467: passes the resolved include paths. Codegen does not decide
   * which header an include names -- PathResolver did, during discovery.
   */
  private transformIncludeDirective(includeText: string): string {
    return includeGenerators.transformIncludeDirective(includeText, {
      sourcePath: this.state.sourcePath,
      rewrites: this.state.includeRewrites,
      kinds: this.state.includeKinds,
      headerExtension: this.state.outputExtensions.header,
    });
  }

  /**
   * Collect function and callback information.
   * Issue #60: Symbol collection extracted to SymbolCollector.
   * This method handles function signatures and callback types (not yet extracted).
   */
  functionCatalog(program: IProgramSyntax): FunctionCatalog {
    const catalog = new FunctionCatalog();
    for (const [index, entry] of program.declarations.entries()) {
      const declaration = entry.declaration;
      // The C that holds a declaration writes the typedefs it names (#2275)
      catalog.enterDeclaration(index);
      if (declaration.kind === "scope") {
        this._collectScopeFunctions(catalog, declaration);
      } else if (declaration.kind === "struct") {
        this._collectStructCallbackFields(catalog, declaration, "");
      } else if (declaration.kind === "function") {
        this._collectTopLevelFunction(catalog, declaration);
      } else if (
        declaration.kind === "variableDeclaration" ||
        declaration.kind === "constructorDeclaration"
      ) {
        // #1562: a file-scope variable is declared `extern` in the header,
        // so the header owns the typedef its type names
        this.noteCallbackReference(catalog, declaration.type, "", true);
      }
    }
    return catalog;
  }

  /**
   * Collect scoped functions and their callback types
   */
  private _collectScopeFunctions(
    catalog: FunctionCatalog,
    scopeDecl: Extract<TDeclarationSyntax, { kind: "scope" }>,
  ): void {
    const scopeName = scopeDecl.name;
    const typeScopePath = this.state.scopePathOf(scopeName);
    for (const { declaration } of scopeDecl.members) {
      if (declaration.kind === "function") {
        this._registerScopeFunction(
          catalog,
          this.state.program?.scopePathOf(scopeName) ?? scopeName,
          declaration,
          typeScopePath,
        );
      }
    }
    for (const { declaration } of scopeDecl.members) {
      if (declaration.kind === "struct") {
        this._collectStructCallbackFields(catalog, declaration, typeScopePath);
      } else if (
        declaration.kind === "variableDeclaration" ||
        declaration.kind === "constructorDeclaration"
      ) {
        this.noteCallbackReference(
          catalog,
          declaration.type,
          typeScopePath,
          true,
        );
      }
    }
  }

  /**
   * Register one scope function: its qualified name, signature, and ADR-029
   * callback type. Extracted so the pre-pass above and nothing else owns the
   * registration -- it must complete for every function in the scope before any
   * reference to one is resolved.
   */
  private _registerScopeFunction(
    catalog: FunctionCatalog,
    declaringScopePath: string,
    funcDecl: IFunctionDeclarationSyntax,
    typeScopePath: string,
  ): void {
    const fullName = this.state.declaredCName(
      declaringScopePath,
      funcDecl.name,
    );
    catalog.addFunction(
      fullName,
      this.extractFunctionSignature(catalog, fullName, funcDecl, typeScopePath),
    );
    // #1484: locals in the body name callback types too.
    this._collectLocalCallbackTypeReferences(
      catalog,
      funcDecl.body,
      typeScopePath,
    );
  }

  /** ADR-029: a struct's callback fields name types its header must typedef */
  private _collectStructCallbackFields(
    catalog: FunctionCatalog,
    structDecl: IStructDeclarationSyntax,
    scopePath: string,
  ): void {
    for (const field of structDecl.fields) {
      if (!this.planType(field.type, scopePath).isCallback) continue;
      const fieldType = this.typeNameIn(field.type, scopePath);
      catalog.notePublicReference(fieldType);
    }
  }

  /**
   * ADR-029: record a written type the typedef pass must cover. Only a type
   * 1.4 settled as a callback is one (#1984) -- read from its plan, not
   * decided again here by looking its name up among the functions.
   */
  private noteCallbackReference(
    catalog: FunctionCatalog,
    type: TTypeSyntax,
    scopePath: string,
    isPublic: boolean,
  ): void {
    if (!this.planType(type, scopePath).isCallback) return;
    const typeName = this.typeNameIn(type, scopePath);
    if (isPublic) {
      catalog.notePublicReference(typeName);
    } else {
      catalog.noteReference(typeName);
    }
  }

  /**
   * Collect top-level function and register as callback type
   */
  private _collectTopLevelFunction(
    catalog: FunctionCatalog,
    funcDecl: IFunctionDeclarationSyntax,
  ): void {
    catalog.addFunction(
      funcDecl.name,
      this.extractFunctionSignature(catalog, funcDecl.name, funcDecl, ""),
    );
    // #1484: locals in the body name callback types too.
    this._collectLocalCallbackTypeReferences(catalog, funcDecl.body, "");
  }

  /**
   * A parameter as the function CONTEXT needs it (#1445).
   *
   * Distinct from `planParameter`, which serves the signature adapter, and the
   * two disagree on purpose -- see `IPlannedFunctionParameter` for the two
   * places and why. This one's `isArray` admits either spelling, and its
   * dimensions are folded to VALUES for ADR-036 bounds checking rather than
   * rendered as C text.
   */
  planFunctionParameter(
    param: IParameterSyntax,
    scopePath: string,
  ): IPlannedFunctionParameter {
    const arrayType = param.type.kind === "array" ? param.type : null;
    const isArray = param.dimensions.length > 0 || arrayType !== null;
    return {
      name: param.name,
      nameSpan: param.nameSpan,
      isConst: !param.mut,
      isArray,
      arrayDimensions: this.foldParameterDimensions(
        param.dimensions,
        arrayType?.dimensions ?? null,
        isArray,
      ),
      stringCapacity: FilePlanner.stringCapacityOf(param.type) ?? undefined,
      type: this.planType(param.type, scopePath),
      typeName: this.typeNameIn(param.type, scopePath),
    };
  }

  /**
   * #1991: 2.2's answer for every parameter of the file, decided before 2.3
   * enters any function, so the argument 2.2 plans and the body 2.3 renders
   * read one answer
   */
  private planParameterInfos(program: IProgramSyntax): {
    readonly infos: ReadonlyMap<string, TParameterInfo>;
    readonly planned: ReadonlyMap<IParameterSyntax, IPlannedFunctionParameter>;
  } {
    const infos = new Map<string, TParameterInfo>();
    const planned = new Map<IParameterSyntax, IPlannedFunctionParameter>();
    const callbacks = {
      isKnownStruct: (typeName: string) => this.queries.isKnownStruct(typeName),
    };
    const planParameters = (
      cName: string,
      fn: IFunctionDeclarationSyntax,
      typeScopePath: string,
    ): void => {
      (fn.parameters ?? []).forEach((param, index) => {
        const parameter = this.planFunctionParameter(param, typeScopePath);
        planned.set(param, parameter);
        infos.set(
          TranspileState.parameterKey(param.nameSpan),
          ParameterInfoPlanner.infoOf(
            parameter,
            index,
            cName,
            callbacks,
            this.state,
          ),
        );
      });
    };
    for (const { declaration, scope } of program.members) {
      if (declaration.kind !== "function") continue;
      if (scope === null) {
        planParameters(declaration.name, declaration, "");
        continue;
      }
      planParameters(
        this.state.declaredCName(
          this.state.program?.scopePathOf(scope) ?? scope,
          declaration.name,
        ),
        declaration,
        this.state.scopePathOf(scope),
      );
    }
    return { infos, planned };
  }

  private parameters(): ReadonlyMap<string, TParameterInfo> {
    invariant(
      this.parametersOrNull !== null,
      "2.2 plans the file's parameters before one is read",
    );
    return this.parametersOrNull;
  }

  /** The parameter `name` binds to at `at`, as 2.2 planned it */
  parameterAt(name: string, at: ISourcePosition): TParameterInfo | undefined {
    return this.state.parameterIn(this.parameters(), name, at);
  }

  /**
   * A parameter's dimensions as VALUES, for ADR-036 bounds checking.
   *
   * Issue #1159: fold through the shared evaluator, and keep the slot when the
   * size does not fold so dimension i still matches subscript i.
   * `parseIntegerLiteral` alone folds literals only, so a const-sized
   * parameter recorded `UNRESOLVED_DIMENSION` and lost ADR-036 bounds checking
   * while the signature folded the same const -- `void fill(u8[SIZE] buf)`
   * emitted `uint8_t buf[6]` and still accepted `buf[9]`.
   */
  private foldParameterDimensions(
    cStyleDimensions: ReadonlyArray<TExpression | null>,
    typeDimensions: ReadonlyArray<TExpression | null> | null,
    isArray: boolean,
  ): readonly number[] {
    if (!isArray) return [];
    if (cStyleDimensions.length > 0) {
      return cStyleDimensions.map(
        (dimension) =>
          (dimension && this.constantOf(dimension)) ?? UNRESOLVED_DIMENSION,
      );
    }
    if (!typeDimensions) return [];
    return typeDimensions.flatMap((dimension) =>
      dimension ? [this.constantOf(dimension) ?? UNRESOLVED_DIMENSION] : [],
    );
  }

  /**
   * ADR-013: Extract function signature from parameter list
   */
  private extractFunctionSignature(
    catalog: FunctionCatalog,
    name: string,
    funcDecl: IFunctionDeclarationSyntax,
    scopePath: string,
  ): FunctionSignature {
    const parameters: Array<{
      name: string;
      baseType: string;
      isConst: boolean;
      isArray: boolean;
    }> = [];

    // #1945: a return type naming a callback type needs that type's typedef
    // in the header beside the prototype, exactly as a parameter does.
    this.noteCallbackReference(catalog, funcDecl.returnType, scopePath, true);

    const params = funcDecl.parameters;
    if (params) {
      for (const param of params) {
        const paramName = param.name;
        const isConst = !param.mut;
        const isArray =
          param.dimensions.length > 0 || param.type.kind === "array";
        const baseType = this.typeNameIn(param.type, scopePath);
        // Issue #1201: a parameter naming a callback type needs that type's
        // typedef emitted, exactly as a struct field does.
        this.noteCallbackReference(catalog, param.type, scopePath, true);
        parameters.push({ name: paramName, baseType, isConst, isArray });
      }
    }

    return { name, parameters };
  }

  /**
   * ADR-029 / #1484: record the callback types named by LOCAL variable
   * declarations in a function body.
   *
   * The three sites that already record a reference -- struct fields, scope
   * member variables, and parameters via `extractFunctionSignature` -- all walk
   * DECLARATIONS. A local variable lives inside a statement, so none of them
   * reach it, and a callback type named only by a local had its `_fp` typedef
   * omitted from the very output that used it: correct type name, no typedef,
   * `unknown type name 'onTick_fp'`.
   *
   * Runs in the pre-pass rather than during generation because
   * `recordCallbackTypedef` consumes this set as each function is emitted; a
   * reference discovered while generating a later body would arrive after the
   * decision it exists to inform.
   */
  private _collectLocalCallbackTypeReferences(
    catalog: FunctionCatalog,
    body: TBlockSyntax,
    scopePath: string,
  ): void {
    for (const statement of body.statements) {
      this.collectCallbackTypeReferencesIn(catalog, statement, scopePath);
    }
  }

  private collectCallbackTypeReferencesIn(
    catalog: FunctionCatalog,
    statement: TStatement,
    scopePath: string,
  ): void {
    const visit = (child: TStatement): void =>
      this.collectCallbackTypeReferencesIn(catalog, child, scopePath);
    switch (statement.kind) {
      case "variableDeclaration":
      case "constructorDeclaration":
        this.noteCallbackReference(catalog, statement.type, scopePath, false);
        return;
      case "for":
        if (statement.init?.kind === "variableDeclaration")
          visit(statement.init);
        StatementChildren.of(statement).forEach(visit);
        return;
      case "if":
      case "while":
      case "doWhile":
      case "forever":
      case "critical":
      case "switch":
      case "block":
        StatementChildren.of(statement).forEach(visit);
        return;
      case "assignment":
      case "expression":
      case "return":
      case "missing":
        return;
      default:
        statement satisfies never;
    }
  }

  /**
   * ADR-029: every function this file can see is a type here too, whether it
   * is declared in this file or reached through an include (#1491).
   *
   * One builder for both (#1929). The signature is READ FROM THE SYMBOL, not
   * re-derived from a parse tree -- "after 1.3, nothing may compute a symbol's
   * name." A symbol's `arrayDimensions` are already const-folded, which is the
   * property MISRA Rule 18.8 needs (#1127). A second, parse-tree builder for
   * local functions used to run afterwards and overwrite this one's result;
   * the two had to share `callbackParamShape` and `typedefParamIsConst`
   * because they disagreed twice (#1529, #1552).
   *
   * Registration is unconditional; EMISSION stays gated by
   * `headerOwnsCallbackTypedef`, which intersects with `callbackTypeReferences`.
   * So a visible function nobody uses as a type still yields no typedef and
   * cannot trip MISRA Rule 2.3 (unused type declarations).
   */
  planCallbackTypes(): ReadonlyMap<string, ICallbackTypeInfo> {
    const callbackTypes = new Map<string, ICallbackTypeInfo>();
    const symbols = this.state.symbols;
    if (!symbols) {
      return callbackTypes;
    }

    // The per-file VISIBLE set: what this file declares, plus what its includes
    // contribute via mergeExternalSymbols. Keyed by transpiled C name.
    // Every function-as-type is found BEFORE any is built: a parameter may name
    // one declared later, and building in one pass made `callIt_fp`'s
    // parameter `tickSource` rather than `tickSource_fp` when `callIt` came
    // first (#1929).
    const functions = new Map<string, IFunctionSymbol>();
    for (const cName of symbols.functionReturnTypes.keys()) {
      // Run-wide identity lookup -- the exact-name index, never the bare-name
      // one, which returns empty for every scoped symbol (#1139).
      const symbol = this.state.symbolTable
        .getOverloadsByCName(cName)
        .find(
          (candidate) =>
            candidate.sourceLanguage === ESourceLanguage.Cnx &&
            SymbolGuards.isFunction(candidate as TSymbol),
        ) as IFunctionSymbol | undefined;

      // #1283 review: StructDefault reads `functionReturnTypes` as the set of
      // function-as-types; it must be exactly the set registered here, or a
      // field's C shape and its default disagree (#1984 types them properly)
      invariant(
        symbol !== undefined,
        `functionReturnTypes holds cnx functions only, but '${cName}' is not one`,
      );
      functions.set(cName, symbol);
    }

    // Registered dependencies-first: every reader that walks `callbackTypes`
    // emits in its order, and C needs `tickSource_fp` declared before a
    // typedef whose parameter or return type (#1945) names it. A cycle cannot
    // be written in C at all; `seen` also stops the walk from looping on one.
    const seen = new Set<string>();
    const register = (cName: string): void => {
      const symbol = functions.get(cName);
      if (!symbol || seen.has(cName)) {
        return;
      }
      seen.add(cName);
      for (const param of symbol.parameters) {
        register(SymbolTypeResolver.getTypeName(param.type));
      }
      register(SymbolTypeResolver.getTypeName(symbol.returnType));
      callbackTypes.set(
        cName,
        this.callbackInfoFromSymbol(cName, symbol, symbols),
      );
    };
    for (const cName of functions.keys()) {
      register(cName);
    }
    return callbackTypes;
  }

  /**
   * Build an `ICallbackTypeInfo` from a resolved function symbol. What it
   * means is `CallbackParameterShape`'s, which 2.1 compares another
   * function's type with too (#1619, #2786).
   */
  private callbackInfoFromSymbol(
    cName: string,
    symbol: IFunctionSymbol,
    symbols: ICodeGenSymbols,
  ): ICallbackTypeInfo {
    return CallbackParameterShape.typeInfo(cName, symbol, {
      program: this.state.program,
      symbols,
      symbolTable: this.state.symbolTable,
    });
  }

  /**
   * Check if an expression is an lvalue that needs & when passed to functions.
   * This includes member access (cursor.x) and array access (arr[i]).
   * Returns the type of lvalue or null if not an lvalue.
   */
  private getLvalueType(expr: TExpression): "member" | "array" | null {
    const view = ExpressionShape.postfixView(expr);
    if (!view) return null;

    const result = CppMemberHelper.getLastPostfixOpType(
      FilePlanner.toPostfixOps(view.ops),
    );

    if (result === "function") return null;
    return result;
  }

  /**
   * Does this member access need a temp variable in C++ mode?
   *
   * Issue #251/#252/#256. True when passing a struct member to a function would
   * fail C++ compilation:
   * 1. Const struct parameter member -> non-const parameter (const T* -> T* invalid)
   * 2. External C struct members of bool/enum type -> u8 parameter (type mismatch)
   * 3. Array element member access (arr[i].member) with external struct elements
   *
   * #1450: this REPORTS `CppMemberHelper`'s answer, which is 2.2 Plan's. All
   * that happens here is parse-tree navigation -- unwrap the postfix, find the
   * base identifier, and pick WHICH of the two Plan questions applies. Named
   * `isCppMemberConversionRequired` until the #1589 review, which is the spelling
   * that says this module decides it.
   */
  private isCppMemberConversionRequired(
    expr: TExpression,
    targetParamBaseType?: string,
  ): boolean {
    if (!this.state.cppMode) return false;
    if (!targetParamBaseType) return false;

    const view = ExpressionShape.postfixView(expr);
    const baseId = ExpressionShape.rootName(expr);
    if (!view || !baseId) return false;

    const ops = view.ops;

    // Case 1: Direct parameter member access (cfg.value)
    const paramInfo = this.parameterAt(baseId, FilePlanner.positionOf(expr));
    if (paramInfo) {
      return CppMemberHelper.needsParamMemberConversion(
        paramInfo,
        targetParamBaseType,
      );
    }

    // Case 2: Array element or function return member access
    return this.isComplexMemberConversionRequired(
      ops,
      baseId,
      targetParamBaseType,
      FilePlanner.positionOf(expr),
    );
  }

  /**
   * Convert parser PostfixOpContext to IPostfixOp interface for CppMemberHelper.
   */
  private static toPostfixOps(ops: readonly TPostfixOpSyntax[]): IPostfixOp[] {
    return ops.map((op) => ({
      hasExpression: op.kind === "subscript",
      hasIdentifier: op.kind === "member",
      hasArgumentList: op.kind === "call" && op.arguments.length > 0,
      textEndsWithParen: op.kind === "call",
    }));
  }

  /**
   * Case 2: array element or function return member access -- arr[i].member,
   * getConfig().member (issue #256).
   *
   * Gathers the inputs `CppMemberHelper` needs (the variable's type info, the
   * postfix ops adapted to `IPostfixOp`) and reports its answer.
   */
  private isComplexMemberConversionRequired(
    ops: readonly TPostfixOpSyntax[],
    baseId: string,
    targetParamBaseType: string,
    at: ISourcePosition,
  ): boolean {
    const typeInfo = this.state.declarationTypeInfo(null, baseId, at);
    return CppMemberHelper.needsComplexMemberConversion(
      FilePlanner.toPostfixOps(ops),
      typeInfo,
      targetParamBaseType,
    );
  }

  /**
   * Issue #246: Check if an expression is a subscript access on a string variable.
   * For example, buf[0] where buf is a string<N>.
   * Used to determine when to cast char* to uint8_t* etc.
   */
  private isStringSubscriptAccess(expr: TExpression): boolean {
    const view = ExpressionShape.postfixView(expr);
    if (!view) return false;

    const ops = view.ops;
    const hasPostfixOps = ops.length > 0;
    const lastOpHasExpression =
      hasPostfixOps && ops.at(-1)!.kind === "subscript";

    const baseId = ExpressionShape.rootName(expr);
    if (!baseId) return false;

    const typeInfo = this.state.declarationTypeInfo(
      null,
      baseId,
      FilePlanner.positionOf(expr),
    );
    const paramInfo = this.parameterAt(baseId, FilePlanner.positionOf(expr));

    return CppMemberHelper.isStringSubscriptPattern(
      hasPostfixOps,
      lastOpHasExpression,
      typeInfo,
      paramInfo?.isString ?? false,
    );
  }

  /**
   * Issue #308: whether a member access argument (`result.data`, at any
   * depth) is stored as a C array, which decays to a pointer when passed, so
   * it takes no `&`. The member's type is the one operand typer's (#1737).
   *
   * Issue #355: "unknown" when there is no struct field info for the member,
   * for defensive code generation that skips potentially dangerous conversions.
   *
   * @returns "array" if definitely an array, "not-array" if definitely not,
   *          "unknown" if struct field info is not available
   */
  private getMemberAccessArrayStatus(
    expr: TExpression,
  ): "array" | "not-array" | "unknown" {
    const view = ExpressionShape.postfixView(expr);
    if (!view) return "not-array";

    if (view.ops.at(-1)?.kind !== "member") return "not-array";

    const baseId = ExpressionShape.rootName(expr);
    if (!baseId || !this.rootBindsToVariable(baseId, expr)) {
      return "not-array";
    }

    const member = OperandTyper.typeOf(expr, this.state.typingContext());
    if (member === null) {
      return "unknown";
    }

    return OperandTyper.decaysToPointer(member) ? "array" : "not-array";
  }

  /** Whether a chain's root names a declaration (#1668) or a parameter */
  private rootBindsToVariable(baseId: string, at: TExpression): boolean {
    return (
      this.state.declarationTypeInfo(
        null,
        baseId,
        FilePlanner.positionOf(at),
      ) !== undefined ||
      this.parameterAt(baseId, FilePlanner.positionOf(at)) !== undefined
    );
  }

  /**
   * A bounded string type's declared capacity, or null (#1445) -- of the
   * element for an array of them, `string<N>[M]` (#1569).
   */
  static stringCapacityOf(type: TTypeSyntax): number | null {
    const element = type.kind === "array" ? type.element : type;
    return element.kind === "string" && element.capacity !== null
      ? Number.parseInt(element.capacity, 10)
      : null;
  }

  /**
   * The C type string of a named struct field, or undefined if the field is not
   * in the type map. #2116: 1.3 stored a C++ `Ns.T` field type as `Ns::T`
   * already (#502), so it is read, not re-spelled.
   */
  private _resolveFieldType(
    fieldName: string,
    structFieldTypes: Map<string, string> | undefined,
  ): string | undefined {
    if (!structFieldTypes?.has(fieldName)) return undefined;
    return structFieldTypes.get(fieldName)!;
  }

  constantOf(expr: TExpression): number | undefined {
    return ConstExprLowering.valueOf(
      expr,
      dimensionEvalOptions(this.transpileState),
    );
  }

  /** #1668 (C7): what an assignment target writes, by the one binder */
  targetDeclaration(target: TExpression): IChainBase {
    const typing = this.state.typingContext();
    const chain = OperandTyper.chainOf(target, typing);
    // Issue #1106/#1114: every run of subscripts within its value's limit
    SubscriptDepthValidator.validate(target, chain.steps);
    return DeclaredTypeInfo.ofChain(
      chain,
      typing.symbols,
      this.state.symbolTable,
      this.state.targetDescription,
    );
  }

  /**
   * The type an assignment's value is rendered against: what the target
   * holds, the destination 2.1's value walk stored (#2722) -- its cnx name,
   * or, where cnx does not fix the width (a header `size_t`), the header's
   * spelling, so the output is the same on every target -- with `::` for a
   * C++ namespace's type. #1760 review: three walkers derived it from the target's shape,
   * and a header `uint8_t` field came back as that spelling, which the
   * MISRA C:2012 Rule 10.3 cast does not read, while a scalar's bit range
   * and a bitmap field had none at all. A slice's value is serialized at
   * its own width, so it has none (#1085).
   */
  private assignedValueType(
    written: IOperandType | null,
    window: TValueWindow | null,
  ): string | null {
    if (window === "array_slice") return null;
    // #2116: a C++ `Ns.T` is already `Ns::T`, as 1.3 stored it
    return written?.cType ?? written?.typeName ?? null;
  }

  /**
   * ADR-024's saturation, and #1668's single-evaluation form of it: a cast
   * whose operand has a side effect -- a call, or a volatile or atomic read,
   * by the one test, `OperandTyper.hasSideEffect`, which counts a call the
   * typer cannot type too (#2727) -- calls a helper, so the operand is
   * evaluated once. A pure operand keeps the bounded ternary.
   */
  private static clampFormOf(
    operandHasSideEffect: boolean,
    operandType: string | null,
    targetTypeName: string,
  ): IPlannedCast["clampForm"] {
    if (!CastRequirement.requiresClamping(operandType, targetTypeName)) {
      return null;
    }
    return operandHasSideEffect ? "helper" : "inline";
  }

  /**
   * 2.3 Render's per-file state, for callers that hold the WALKER (#1452 box 4).
   *
   * An accessor rather than widening `host`, so `Transpiler` reaches the state
   * without reaching `CodeGenerator`. It was described as narrow on the grounds
   * that `Transpiler` needed one flag off it (ADR-040's ISR typedef); it names
   * `transpileState` 45 times, so what it is narrow about is the OBJECT
   * exposed, not the number of reads.
   *
   * The walk itself does not go through here -- it holds the state directly as
   * `this.state`.
   */
  get transpileState(): TranspileState {
    return this.state;
  }
}

export default FilePlanner;
