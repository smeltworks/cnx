/**
 * ScopeGenerator - ADR-016 Scope Declaration Generation
 *
 * Generates C code from cnx scope declarations with visibility control.
 * Scopes provide namespace prefixing and static/extern visibility.
 *
 * Example:
 *   scope Driver {
 *     private u32 counter;
 *     public fn init() -> void { counter <- 0; }
 *   }
 *   ->
 *   // Scope: Driver
 *   static uint32_t Driver_counter = 0;
 *   void Driver_init(void) { Driver_counter = 0; }
 *
 * ## It renders a plan; it does not read a tree (#1445 box 3)
 *
 * Which members this scope has, which of four kinds each one is, which types it
 * contributes to the `.c` and in what order, and whether a private const scalar
 * is skipped -- all of that is `CodeGenerator.planScope` now.
 *
 * ## Why nearly everything here is a thunk
 *
 * `setCurrentScope` is the first thing this generator does, and every type name
 * below resolves against the path it sets: a bare `Flags` inside `scope Chip`
 * emits `Chip__Flags`. A value rendered at PLAN time resolves against the outer
 * path instead and emits `Flags` -- wrong, and silent. So a member's type, a
 * method's return type, its parameter plan and a register's plan are all
 * unevaluated on arrival, even though every one of them is needed
 * unconditionally.
 *
 * Wrapping the planner in `state.withScopePath` would make eager renders
 * resolve correctly and would still be wrong: the bodies have to render inside
 * `enterFunctionContext`, so they would stay thunks while everything else moved
 * ahead of them -- and in C++ that shifts `getNextTempVarName` allocation
 * between initializers and bodies, which renames temps in the emitted C.
 */
import ConstQualifier from "../../../../../utils/ConstQualifier";
import VariableModifierBuilder from "../../helpers/VariableModifierBuilder";
import SettledCallback from "../../../../../utils/SettledCallback";
import IGeneratorInput from "../IGeneratorInput";
import IGeneratorState from "../IGeneratorState";
import IGeneratorOutput from "../IGeneratorOutput";
import IOrchestrator from "../IOrchestrator";
import IPlannedScope from "../../types/IPlannedScope";
import type IScopeTypeLines from "../../types/IScopeTypeLines";
import type IScopeStorageLines from "../../types/IScopeStorageLines";
import TGeneratorFn from "../TGeneratorFn";
import TPlannedScopeMember from "../../types/TPlannedScopeMember";
import TPlannedScopeVariable from "../../types/TPlannedScopeVariable";
import generateRegister from "./RegisterGenerator";
import atomicGenerators from "../statements/AtomicGenerator";
import AdrProvenance from "../../../../../instrumentation/AdrProvenance";
import DeclaredPointer from "../../../../../utils/DeclaredPointer";
import generateEnumHeader from "../../../headers/generators/generateEnumHeader";
import generateBitmapHeader from "../../../headers/generators/generateBitmapHeader";
import generateStructHeader from "../../../headers/generators/generateStructHeader";
import type IHeaderTypeInput from "../../../headers/generators/IHeaderTypeInput";
import type TranspileState from "../../../../TranspileState";
import ReturnBuffer from "../../../../../utils/ReturnBuffer";

/**
 * The header's own per-type emitters, by kind.
 *
 * #1300: the TEXT comes from the header rather than from inline emitters here.
 * Codegen used to have its own, reached only when a file had no header at all;
 * when private types started routing through them they were found to disagree
 * with the header in two ways, each an exit-0 miscompile -- they emitted in
 * source order rather than grouped by kind, so a struct naming an enum declared
 * below it forward-referenced, and they had no ADR-029 callback resolution, so
 * a function-typed field came out as the bare function name.
 *
 * The ORDER is `ScopeText`'s, from the plan's facts; this map only says who
 * renders what.
 */
const HEADER_TYPE_EMITTERS: Readonly<
  Record<
    IPlannedScope["typeDefinitions"][number]["kind"],
    (name: string, input: IHeaderTypeInput) => string
  >
> = {
  enum: generateEnumHeader,
  bitmap: generateBitmapHeader,
  struct: generateStructHeader,
};

/**
 * Render the type definitions this scope contributes to the `.c`.
 */
function renderTypeDefinitions(
  plan: IPlannedScope,
  input: IGeneratorInput,
  state: TranspileState,
): IScopeTypeLines[] {
  const symbols = input.symbols;
  if (!symbols || plan.typeDefinitions.length === 0) {
    return [];
  }

  const typeInput: IHeaderTypeInput = {
    ...symbols,
    symbolTable: state.symbolTable,
    callbackTypes: state.callbackTypes,
    callbackFields:
      state.program === null
        ? undefined
        : SettledCallback.fieldsOf(state.program, symbols.structFields),
  };

  return plan.typeDefinitions.map((definition) => ({
    kind: definition.kind,
    cName: definition.cName,
    rank: definition.rank,
    lines: [
      HEADER_TYPE_EMITTERS[definition.kind](definition.cName, typeInput),
      // ADR-049 (#1414): a load helper reads the type, so it comes after it
      ...definition.loadHelpers.flatMap((load) =>
        atomicGenerators.generateAtomicLoadHelper(load),
      ),
    ],
  }));
}

/**
 * Render a scope variable, or null when the plan says it is not emitted.
 */
function renderScopeVariable(
  plan: TPlannedScopeVariable,
  orchestrator: IOrchestrator,
): string | null {
  switch (plan.kind) {
    // Issue #282/#500: a private const scalar is inlined at its uses. Nothing
    // is rendered -- not even the type, which would register an include for a
    // declaration that never appears.
    case "skipped":
      return null;

    // Issue #375: constructor syntax.
    case "constructor": {
      // ADR-016: All scope variables are emitted at file scope
      const type = plan.renderType();
      const prefix = plan.isPrivate ? "static " : "";
      return `${prefix}${type} ${plan.fullName}(${plan.args.join(", ")});`;
    }

    case "regular":
      return renderRegularVariable(plan, orchestrator);
  }
}

/**
 * Render a regular (non-constructor) scope variable declaration.
 */
function renderRegularVariable(
  plan: Extract<TPlannedScopeVariable, { kind: "regular" }>,
  orchestrator: IOrchestrator,
): string {
  // ADR-016: All scope variables are emitted at file scope (static-like persistence).
  // A callback-typed member is its `_fp` typedef, as every type is written (#1200)
  let type = plan.renderType();

  // Issue #948/#958: a scope member of an opaque type is declared as a pointer.
  // #1610: `plan.isPointer` is the declaration's `DeclaredPointer` answer
  // (`TranspileState.isDeclaredPointer`), the fact the header's `extern` and
  // 2.2's null initializer are planned from too, so the `*` cannot disagree
  // with either.
  const spelled = DeclaredPointer.spell(type, plan.isPointer);
  if (spelled !== type) {
    // ADR-030 decided here: the type is incomplete, so the member is emitted as
    // a pointer. Recorded at the DECLARATION's position, which is what puts this
    // in the scope-member context rather than crediting the scope keyword's line.
    // #1511: opacity is a fact of the whole program (one mark, one rule), so
    // this is the point where a cross-file fact changes generated shape -- and
    // the only kind of site the
    // matrix can derive an occupancy from for ADR-030's OPAQUE-HANDLE half,
    // which reports nothing. The ADR's other half raises E0422/E0423/E0426/E0427
    // and its fixtures occupy cells here on their own reported positions (#1582),
    // so an occupied cell is not evidence that this line still exists.
    AdrProvenance.record(
      "030",
      plan.declarationLine,
      undefined,
      plan.declaredAt,
    );
    type = spelled;
    // A call site reads the same fact from the member's declared type
    // (`DeclaredPointer`), so nothing is recorded here for it: the set of
    // generated names this used to fill was a second store of that fact.
  }

  // Issue #998: modifiers come from the one builder. For scope variables:
  // static for private, no modifier for public; then the qualifiers, in the
  // order every declaration writes them.
  const staticPrefix = plan.isPrivate ? "static " : "";
  const qualifiers = VariableModifierBuilder.toPrefix({
    extern: "",
    volatile: plan.volatile,
    const: ConstQualifier.prefix(type, plan.isConst),
  });

  // ADR-015's zero, or the null pointer for a scalar declared as one (#948,
  // #958, #996, #1610): 2.2 decided which, so the initializer is the plan's.
  // Rendered first, so a note it queues is written above the declaration.
  const initializer = plan.renderInitializer();
  const queued = orchestrator.flushPendingTempDeclarations();
  const notes =
    orchestrator.forwarderDeclarations() +
    plan.note +
    (queued === "" ? "" : queued + "\n");

  // Build declaration with all dimensions
  let decl = `${notes}${staticPrefix}${qualifiers}${type} ${plan.fullName}`;
  decl += plan.renderArrayTypeDimensions();

  if (plan.renderCStyleDimensions) {
    // C-style or additional dimensions
    decl += plan.renderCStyleDimensions();
  }

  // ADR-045: Add string capacity dimension for string arrays
  decl += plan.renderStringCapacityDimension();

  decl += initializer;

  return decl + ";";
}

/** A scope function as rendered: its definition, and its declaration */
interface IRenderedScopeFunction {
  readonly lines: string[];
  /** The function's declaration, where it is private: no header declares it */
  readonly privatePrototype: string | null;
}

/**
 * Render a scope function: its definition, and any callback typedef it records.
 */
function renderScopeFunction(
  plan: Extract<TPlannedScopeMember, { kind: "function" }>,
  orchestrator: IOrchestrator,
): IRenderedScopeFunction {
  const returnType = plan.renderReturnType();
  const prefix = plan.isPrivate ? "static " : "";

  // Issues #269/#477, ADR-016 (and #281's modifiedParameters clear): the same
  // four facts a top-level function sets, through the same call. #1277: the
  // return type was the one this copy omitted, so no `return` in a scope
  // method knew its type.
  //
  // #1445: the parameter plan is the orchestrator's -- this call and the
  // file-scope one would otherwise be two derivations of one parameter list --
  // and it is unevaluated until here, because a parameter's type resolves
  // against the scope path this generator has already entered.
  orchestrator.enterFunctionContext(plan.fullName, plan.planParameters());

  // Issue #281: Generate body FIRST to track parameter modifications,
  // then generate parameter list using that tracking info
  const body = plan.renderBody();

  // Now generate parameter list
  const params = plan.renderParameterList();
  const moveComments = orchestrator.movedParameterComments();

  orchestrator.exitFunctionContext();

  // #1209: a `string<N>` or array return fills the caller's buffer
  const returnBuffer = plan.renderReturnBuffer();
  const signature = ReturnBuffer.signature(returnType, params, returnBuffer);
  const lowered =
    returnBuffer === null ? "" : `${ReturnBuffer.SIGNATURE_COMMENT}\n`;
  const declared = `${prefix}${signature.returnType} ${plan.fullName}(${signature.params})`;
  const lines: string[] = [];
  lines.push(
    "",
    `${orchestrator.forwarderDeclarations()}${moveComments}${lowered}${declared} ${body}`,
  );

  // ADR-029: Generate callback typedef only if used as a type
  orchestrator.recordCallbackTypedef(plan.fullName);

  return { lines, privatePrototype: plan.isPrivate ? `${declared};` : null };
}

/** The lines a scope member contributes, and to which piece of the block */
interface IRenderedScopeMember {
  /** Everything but a function's definition */
  readonly storage: string[];
  /** A private function's definition */
  readonly privateFunction: string[];
  /** A public function's definition */
  readonly publicFunction: string[];
  /**
   * A private function's declaration: no header declares it, storage may
   * hold its address, and any function of the scope may call it
   */
  readonly prototype: string[];
}

/**
 * Render a single scope member and return the lines it contributes.
 */
function renderScopeMember(
  member: TPlannedScopeMember,
  input: IGeneratorInput,
  state: IGeneratorState,
  orchestrator: IOrchestrator,
): IRenderedScopeMember {
  // #1241: ADR-016's rule -- a scope member is emitted at file scope under a
  // scope-qualified C name, with visibility deciding linkage -- fires once per
  // member, here. Recorded for EVERY member, including the ones nothing is
  // emitted for, because the occupancy it feeds is about where the decision was
  // taken and not about whether that decision produced text.
  AdrProvenance.record("016", member.adrLine, undefined, "its-position");

  switch (member.kind) {
    case "variable": {
      const code = renderScopeVariable(member.variable, orchestrator);
      return storageOnly(code === null ? [] : [code]);
    }

    case "function": {
      const rendered = renderScopeFunction(member, orchestrator);
      const isPrivate = rendered.privatePrototype !== null;
      return {
        storage: [],
        privateFunction: isPrivate ? rendered.lines : [],
        publicFunction: isPrivate ? [] : rendered.lines,
        prototype: isPrivate ? [rendered.privatePrototype] : [],
      };
    }

    case "register": {
      const result = generateRegister(
        member.planRegister(),
        input,
        state,
        orchestrator,
      );
      // #1445: the file-scope caller reaches this same generator through
      // `CodeGenWalker.invokeGenerator`, which applies its effects. This branch
      // used to return only the code, so one function had two callers honoring
      // half its contract -- safe solely because `effects` is hardcoded `[]`
      // today. The first effect added here (a `stdint` include for a member's
      // backing type, say) would have been emitted at file scope and silently
      // dropped inside a scope.
      orchestrator.applyEffects(result.effects);
      // A register whose C its header holds has no line here
      return storageOnly(result.code === "" ? [] : ["", result.code]);
    }

    case "registerLayout": {
      const code = member.render();
      return storageOnly(code === "" ? [] : ["", code]);
    }

    case "other":
      return storageOnly([]);
  }
}

/** A member that is no function: all its lines are storage */
function storageOnly(storage: string[]): IRenderedScopeMember {
  return { storage, privateFunction: [], publicFunction: [], prototype: [] };
}

/**
 * Generate C code from a cnx scope declaration.
 *
 * ADR-016: Scopes provide:
 * - Namespace prefixing (Scope_member)
 * - Visibility control (private -> static, public -> extern)
 * - Organization without runtime overhead
 */
const generateScope: TGeneratorFn<IPlannedScope> = (
  plan: IPlannedScope,
  input: IGeneratorInput,
  state: IGeneratorState,
  orchestrator: IOrchestrator,
): IGeneratorOutput => {
  // Set current scope for nested generation (imperative, not effect-based).
  // Everything below renders inside this window.
  orchestrator.setCurrentScope(plan.name);

  // #1300: types first, before anything that can name them.
  const types = renderTypeDefinitions(plan, input, orchestrator.state);
  const prototypes: string[] = [];
  const variables: IScopeStorageLines[] = [];
  const privateFunctions: string[] = [];
  const publicFunctions: string[] = [];

  // Members render in source order whichever lines they contribute: a
  // temporary's name is counted as it is rendered
  for (const member of plan.members) {
    const rendered = renderScopeMember(member, input, state, orchestrator);
    if (rendered.storage.length > 0) {
      variables.push({
        rank: member.kind === "variable" ? member.rank : null,
        lines: rendered.storage,
      });
    }
    prototypes.push(...rendered.prototype);
    privateFunctions.push(...rendered.privateFunction);
    publicFunctions.push(...rendered.publicFunction);
  }

  // Clear scope at end
  orchestrator.setCurrentScope(null);

  return {
    // The caller writes the scope once, from every block of it (ADR-016)
    code: "",
    scopeBlock: {
      comments: [],
      typedefs: [],
      types,
      prototypes,
      variables,
      privateFunctions,
      publicFunctions,
    },
    effects: [],
  };
};
export default generateScope;
