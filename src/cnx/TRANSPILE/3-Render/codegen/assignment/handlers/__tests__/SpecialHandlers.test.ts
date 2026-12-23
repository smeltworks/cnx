/**
 * Unit tests for SpecialHandlers.
 * Tests atomic RMW and overflow clamp handler functions.
 */

import OverflowHelper from "../../../../../2-Plan/OverflowHelper";
import type TBoundedOperation from "../../../../../../types/TBoundedOperation";
import AssignmentClassifier from "../../../../../2-Plan/AssignmentClassifier";
import { beforeEach, describe, expect, it, vi } from "vitest";
import specialHandlers from "../SpecialHandlers";
import AssignmentKind from "../../../../../../types/AssignmentKind";
import IAssignmentContext from "../../../../../2-Plan/types/IAssignmentContext";
import TranspileState from "../../../../../TranspileState";
import HandlerTestUtils from "./handlerTestUtils";
import type IOperandType from "../../../../../../types/IOperandType";

/** 2.2's plan for an atomic `u32` compound write on an LDREX/STREX target */
const PLANNED_ATOMIC = {
  form: "ldrex-strex",
  typeName: "u32",
  cType: "uint32_t",
  operandCType: "uint32_t",
} as const;

/**
 * The helper an atomic `u32` `+<-` calls when its target declares no modifier:
 * the compound rule clamps it (ADR-044's default, and #2617 for a target that
 * declares none), as `tests/atomic/atomic-compound-ops` emits
 */
const CLAMPED_ADD = "cnx_clamp_add_u32";
import enterScope from "../../../../../__tests__/enterScope";

/**
 * Create mock context for testing.
 */
function createMockContext(
  overrides: Partial<IAssignmentContext> = {},
  valueType?: IOperandType | null,
): IAssignmentContext {
  // Default resolved values based on first identifier
  const identifiers = overrides.identifiers ?? ["counter"];
  const resolvedTarget = overrides.resolvedTarget ?? identifiers[0];
  const resolvedBaseIdentifier =
    overrides.resolvedBaseIdentifier ?? identifiers[0];

  const ctx = {
    identifiers,
    ...HandlerTestUtils.subscriptsOf([]),
    isCompound: true,
    cnxOp: "+<-",
    cOp: "+=",
    generatedValue: "1",
    // #1445: renders, not nodes -- each delegates to the mocked generator the
    // cases already configure, so a case that overrides
    // `generateAssignmentTarget` or `analyzeMemberChainForBitAccess` still
    // controls what this returns.
    renderTarget: () =>
      HandlerTestUtils.planner().generateAssignmentTarget(null as never),
    analyzeTargetForBitAccess: () =>
      HandlerTestUtils.planner().analyzeMemberChainForBitAccess(null as never),
    targetLine: 1,
    hasValue: true,
    floatBits: null,
    atomic: PLANNED_ATOMIC,
    valueExpressionType: () => null,
    valueIntegerType: () => null,
    foldValue: () =>
      HandlerTestUtils.planner().tryEvaluateConstant(null as never),
    postfixOps: [],
    hasThis: false,
    hasGlobal: false,
    hasMemberAccess: false,
    hasArrayAccess: false,
    postfixOpsCount: 0,
    memberAccessDepth: 0,
    subscriptDepth: 0,
    isSimpleIdentifier: true,
    isSimpleThisAccess: false,
    isSimpleGlobalAccess: false,
    resolvedTarget,
    resolvedBaseIdentifier,
    // #1452 box 4: a handler reaches 2.3's per-file state through the context
    // it is handed, so the mock context carries the same instance the test
    // set its facts up on.
    state,
    plannedWholeArray: null,
    plannedBitmapWidth: null,
    plannedBitmapClamp: null,
    plannedBounds: null,
    plannedStoreBounds: null,
    narrowBounds: HandlerTestUtils.narrowBounds,
    ...overrides,
  } as IAssignmentContext;
  // #1668 (C7): what the target writes, as the binder would bind it
  const target = overrides.target ?? HandlerTestUtils.targetOf(state, ctx);
  const plannedOverflow =
    overrides.plannedOverflow === undefined
      ? HandlerTestUtils.plannedClampOf(ctx, target, valueType)
      : overrides.plannedOverflow;
  return { ...ctx, target, plannedOverflow };
}

let state = new TranspileState();

/** #1754: a float value's type, as of `s.v` in `y *<- s.v` -- 2.1 evaluates the compound at no integer type */
const FLOATING = HandlerTestUtils.operandOf("f32", false, false);

describe("SpecialHandlers", () => {
  beforeEach(() => {
    state = new TranspileState();
    HandlerTestUtils.setupMockGenerator(state);
    HandlerTestUtils.setupMockSymbols(state);
  });

  describe("handler registration", () => {
    it("registers all expected special assignment kinds", () => {
      const kinds = specialHandlers.map(([kind]) => kind);

      expect(kinds).toContain(AssignmentKind.ATOMIC_RMW);
      expect(kinds).toContain(AssignmentKind.ATOMIC_STORE);
      expect(kinds).toContain(AssignmentKind.OVERFLOW_HELPER);
    });

    it("exports exactly 4 handlers", () => {
      expect(specialHandlers).toHaveLength(4);
    });
  });

  // ADR-049 Q4 (#1414): a store wider than the word, in the planned form
  describe("handleAtomicStore (ATOMIC_STORE)", () => {
    const getHandler = () =>
      specialHandlers.find(
        ([kind]) => kind === AssignmentKind.ATOMIC_STORE,
      )?.[1];
    const WHOLE = {
      form: "interrupt-mask",
      typeName: "u64",
      cType: "uint64_t",
      bits: 64,
      operandCType: "uint64_t",
      exclusive: null,
      whole: true,
    } as const;

    it("stores the value, not one computed from the value read", () => {
      const generateAtomicStore = vi.fn().mockReturnValue("masked store");
      const generateAssignmentTarget = vi.fn().mockReturnValue("ticks");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicStore,
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        isCompound: false,
        cOp: "=",
        cnxOp: "<-",
        generatedValue: "42ULL",
        atomic: WHOLE,
      });

      expect(getHandler()!(ctx)).toBe("masked store");
      const [target, value, atomic, newValue] =
        generateAtomicStore.mock.calls[0];
      expect([target, value, atomic]).toEqual(["ticks", "42ULL", WHOLE]);
      expect(newValue("ticks", "42ULL")).toBe("42ULL");
    });

    it("is reached only with a whole store's plan", () => {
      const ctx = createMockContext({ isCompound: false, atomic: null });
      expect(() => getHandler()!(ctx)).toThrow(
        "ATOMIC_STORE is classified only for a store 2.2 planned whole",
      );
    });
  });

  // ADR-034: a compound on a whole bitmap, at its width, clamped (#2583)
  describe("handleBitmapCompound (BITMAP_COMPOUND)", () => {
    const plannedBitmapWidth = {
      cType: "uint8_t",
      widthMask: null,
      computedType: "uint32_t",
      saturatesAt: [],
      converted: [true, true],
    };
    const plannedBitmapClamp = {
      ...plannedBitmapWidth,
      helper: "cnx_clamp_enum_field_u8",
      fields: [
        {
          mask: "0x3U",
          offset: "0U",
          runs: "cnx_enum_runs_Mode",
          length: "2U",
        },
      ],
    };
    const handler = () =>
      specialHandlers.find(
        ([kind]) => kind === AssignmentKind.BITMAP_COMPOUND,
      )![1];

    it("computes the result at the bitmap's width and clamps it", () => {
      const ctx = createMockContext({
        atomic: null,
        plannedBitmapWidth,
        plannedBitmapClamp,
        renderTarget: () => "control",
      });
      expect(handler()(ctx)).toBe(
        "control = cnx_clamp_enum_field_u8((uint8_t)((uint32_t)control + (uint32_t)1), 0x3U, 0U, cnx_enum_runs_Mode, 2U);",
      );
    });

    it("keeps an operand of lower precedence one operand", () => {
      const ctx = createMockContext({
        atomic: null,
        cOp: "&=",
        generatedValue: "x | 0x10",
        plannedBitmapWidth,
        renderTarget: () => "control",
      });
      expect(handler()(ctx)).toBe(
        "control = (uint8_t)((uint32_t)control & (uint32_t)(x | 0x10));",
      );
    });

    it("masks a bitmap narrower than its backing type, with no clamp to pass through", () => {
      const ctx = createMockContext({
        atomic: null,
        plannedBitmapWidth: {
          cType: "uint32_t",
          widthMask: "0xFFFFFFU",
          computedType: "uint32_t",
          saturatesAt: [],
          converted: [true, true],
        },
        renderTarget: () => "wide",
      });
      expect(handler()(ctx)).toBe(
        "wide = ((uint32_t)((uint32_t)wide + (uint32_t)1) & 0xFFFFFFU);",
      );
    });

    it("reaches a target whose subscript has a side effect once, through a temp", () => {
      const ctx = createMockContext({
        atomic: null,
        plannedBitmapWidth,
        plannedBitmapClamp,
        renderTarget: () => "many[pick()]",
        targetIndexHasSideEffect: true,
      });
      const code = handler()(ctx);
      expect(code).toContain("ADR-034: target reached once");
      expect(code).toMatch(
        /\{ volatile uint8_t\* (\w+) = &many\[pick\(\)\]; \*\1 = cnx_clamp_enum_field_u8\(\(uint8_t\)\(\(uint32_t\)\*\1 \+ \(uint32_t\)1\), 0x3U, 0U, cnx_enum_runs_Mode, 2U\); \}/,
      );
    });

    it("hands the atomic read-modify-write its computed result at the width, clamped", () => {
      const generateAtomicRMW = vi.fn().mockReturnValue("atomic");
      HandlerTestUtils.setupMockGenerator(state, { generateAtomicRMW });
      const atomic = specialHandlers.find(
        ([kind]) => kind === AssignmentKind.ATOMIC_RMW,
      )![1];
      atomic(createMockContext({ plannedBitmapWidth, plannedBitmapClamp }));
      const clampResult = generateAtomicRMW.mock.calls[0][5];
      expect(clampResult("__old", "+", "__operand")).toBe(
        "cnx_clamp_enum_field_u8((uint8_t)((uint32_t)__old + (uint32_t)__operand), 0x3U, 0U, cnx_enum_runs_Mode, 2U)",
      );
    });
  });

  describe("handleAtomicRMW (ATOMIC_RMW)", () => {
    const getHandler = () =>
      specialHandlers.find(([kind]) => kind === AssignmentKind.ATOMIC_RMW)?.[1];

    it("delegates to generateAtomicRMW for simple identifier", () => {
      HandlerTestUtils.declareTypes(state, [
        ["counter", { baseType: "u32", isAtomic: true }],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("LDREX/STREX pattern");
      const generateAssignmentTarget = vi.fn().mockReturnValue("counter");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget,
      });
      const ctx = createMockContext();

      const result = getHandler()!(ctx);

      expect(generateAtomicRMW).toHaveBeenCalledWith(
        "counter",
        "+=",
        "1",
        PLANNED_ATOMIC,
        CLAMPED_ADD,
        null,
      );
      expect(result).toBe("LDREX/STREX pattern");
    });

    it("handles this.member atomic variable", () => {
      enterScope(state, "Motor");
      HandlerTestUtils.declareTypes(state, [
        ["Motor__count", { baseType: "u32", isAtomic: true }],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("atomic result");
      const generateAssignmentTarget = vi.fn().mockReturnValue("Motor__count");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        scopePath: "Motor",
        identifiers: ["count"],
        isSimpleIdentifier: false,
        isSimpleThisAccess: true,
      });

      const result = getHandler()!(ctx);

      expect(generateAtomicRMW).toHaveBeenCalledWith(
        "Motor__count",
        "+=",
        "1",
        PLANNED_ATOMIC,
        CLAMPED_ADD,
        null,
      );
      expect(result).toBe("atomic result");
    });

    // #1357: qualify through the whole scope chain, not the leaf.
    // `setCurrentScopeByPath("Outer.Inner")` resolves a scope whose parent is
    // `Outer`, and the type registry is populated through the chain-walking
    // encoder (`ScopeUtils`). A
    // handler that joins `currentScopePath.name` asks for `Inner__count` and misses.
    //
    // Not reachable from .cnx: `scopeMember` admits no `scopeDeclaration`
    // (grammar/Cnx.g4:81-89), so no fixture can build depth two. It is
    // reachable here because `SymbolRegistry.getOrCreateScope` takes a dotted
    // path, which makes this the only level the encoder can be proven at.
    //
    // Negative control: "handles this.member atomic variable" above, which
    // asserts the depth-one case still qualifies as `Motor__count`. A change
    // that dropped the scope entirely would pass this test and fail that one.
    it("qualifies a this.member atomic variable through the whole scope chain", () => {
      enterScope(state, "Outer.Inner");
      HandlerTestUtils.declareTypes(state, [
        ["Outer__Inner__count", { baseType: "u32", isAtomic: true }],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("atomic result");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget: vi
          .fn()
          .mockReturnValue("Outer__Inner__count"),
      });
      const ctx = createMockContext({
        scopePath: "Outer.Inner",
        identifiers: ["count"],
        isSimpleIdentifier: false,
        isSimpleThisAccess: true,
      });

      getHandler()!(ctx);

      expect(generateAtomicRMW).toHaveBeenCalledWith(
        "Outer__Inner__count",
        "+=",
        "1",
        PLANNED_ATOMIC,
        CLAMPED_ADD,
        null,
      );
    });

    it("handles global.member atomic variable", () => {
      HandlerTestUtils.declareTypes(state, [
        ["globalCounter", { baseType: "u32", isAtomic: true }],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("global atomic result");
      const generateAssignmentTarget = vi.fn().mockReturnValue("globalCounter");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["globalCounter"],
        isSimpleIdentifier: false,
        isSimpleGlobalAccess: true,
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("global atomic result");
    });

    it("handles subtract operation", () => {
      HandlerTestUtils.declareTypes(state, [
        ["counter", { baseType: "u32", isAtomic: true }],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("atomic sub");
      const generateAssignmentTarget = vi.fn().mockReturnValue("counter");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        cnxOp: "-<-",
        cOp: "-=",
      });

      getHandler()!(ctx);

      expect(generateAtomicRMW).toHaveBeenCalledWith(
        "counter",
        "-=",
        "1",
        PLANNED_ATOMIC,
        "cnx_clamp_sub_u32",
        null,
      );
    });

    it("calls no helper for a target that wraps", () => {
      HandlerTestUtils.declareTypes(state, [
        [
          "counter",
          { baseType: "u32", isAtomic: true, overflowBehavior: "wrap" },
        ],
      ]);
      const generateAtomicRMW = vi.fn().mockReturnValue("atomic wrap");
      const generateAssignmentTarget = vi.fn().mockReturnValue("counter");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget,
      });

      getHandler()!(createMockContext());

      expect(generateAtomicRMW).toHaveBeenCalledWith(
        "counter",
        "+=",
        "1",
        PLANNED_ATOMIC,
        null,
        null,
      );
    });
  });

  describe("handleOverflowHelper (OVERFLOW_HELPER)", () => {
    const getHandler = () =>
      specialHandlers.find(
        ([kind]) => kind === AssignmentKind.OVERFLOW_HELPER,
      )?.[1];

    it("generates clamp add helper for u8", () => {
      HandlerTestUtils.declareTypes(state, [
        ["saturated", { baseType: "u8", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("saturated");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["saturated"],
        generatedValue: "200",
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("saturated = cnx_clamp_add_u8(saturated, 200);");
    });

    it("generates clamp sub helper for u16", () => {
      HandlerTestUtils.declareTypes(state, [
        ["value", { baseType: "u16", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("value");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["value"],
        cnxOp: "-<-",
        cOp: "-=",
        generatedValue: "100",
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("value = cnx_clamp_sub_u16(value, 100);");
    });

    it("generates clamp mul helper for u32", () => {
      HandlerTestUtils.declareTypes(state, [
        ["result", { baseType: "u32", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("result");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["result"],
        cnxOp: "*<-",
        cOp: "*=",
        generatedValue: "2",
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("result = cnx_clamp_mul_u32(result, 2);");
    });

    it("is not a clamp for a float target", () => {
      HandlerTestUtils.declareTypes(state, [
        ["f", { baseType: "f32", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("f");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["f"],
        generatedValue: "1000.0",
      });

      expect(AssignmentClassifier.compoundOverflow(ctx)).toBeNull();
    });

    it("is not a clamp for an f64 target", () => {
      HandlerTestUtils.declareTypes(state, [
        ["d", { baseType: "f64", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("d");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["d"],
        cnxOp: "-<-",
        cOp: "-=",
        generatedValue: "0.5",
      });

      expect(AssignmentClassifier.compoundOverflow(ctx)).toBeNull();
    });

    it("is not a clamp for an operator with no helper", () => {
      HandlerTestUtils.declareTypes(state, [
        ["value", { baseType: "u32", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("value");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["value"],
        cnxOp: "/<-",
        cOp: "/=",
        generatedValue: "2",
      });

      expect(AssignmentClassifier.compoundOverflow(ctx)).toBeNull();
    });

    it("handles this.member with clamp", () => {
      enterScope(state, "Motor");
      HandlerTestUtils.declareTypes(state, [
        ["Motor__speed", { baseType: "u8", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("Motor__speed");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        scopePath: "Motor",
        identifiers: ["speed"],
        isSimpleIdentifier: false,
        isSimpleThisAccess: true,
        generatedValue: "10",
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("Motor__speed = cnx_clamp_add_u8(Motor__speed, 10);");
    });

    it("handles global.member with clamp", () => {
      HandlerTestUtils.declareTypes(state, [
        ["globalValue", { baseType: "i16", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("globalValue");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext({
        identifiers: ["globalValue"],
        isSimpleIdentifier: false,
        isSimpleGlobalAccess: true,
        generatedValue: "50",
      });

      const result = getHandler()!(ctx);

      expect(result).toBe("globalValue = cnx_clamp_add_i16(globalValue, 50);");
    });

    // #1668: `y *<- s.v` is `y <- y * s.v`, and the integer helper truncated
    // the float operand before multiplying.
    it("is not a clamp when the value has a floating operand", () => {
      HandlerTestUtils.declareTypes(state, [
        ["scaled", { baseType: "u32", overflowBehavior: "clamp" }],
      ]);
      const generateAssignmentTarget = vi.fn().mockReturnValue("scaled");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget,
      });
      const ctx = createMockContext(
        {
          identifiers: ["scaled"],
          cnxOp: "*<-",
          cOp: "*=",
          generatedValue: "s.v",
        },
        FLOATING,
      );

      expect(AssignmentClassifier.compoundOverflow(ctx)).toBeNull();
    });
  });

  // ADR-044 (#2602): `x op<- v` into a bounded place is `x <- x op v`
  describe("a compound into a bounded place", () => {
    const getHandler = (kind: AssignmentKind) =>
      specialHandlers.find(([candidate]) => candidate === kind)?.[1];
    const spelled = (text: string) => ({
      text,
      typeName: "u8",
      verbatim: false,
      casts: [],
    });
    const reduced = (
      operation: TBoundedOperation,
      low: string,
      high: string,
    ) => ({
      narrowing: {
        helper: OverflowHelper.ofBoundedOperation(operation, "u8"),
        low: spelled(low),
        high: spelled(high),
        declaredAt: "its-position" as const,
      },
      ofOperands: true,
    });
    const narrowed = (low: string, high: string) => ({
      narrowing: {
        helper: OverflowHelper.ofBounds("wrap", "u8"),
        low: spelled(low),
        high: spelled(high),
        declaredAt: "its-position" as const,
      },
      ofOperands: false,
    });
    const targeting = (target: string) => {
      HandlerTestUtils.declareTypes(state, [[target, { baseType: "u8" }]]);
      HandlerTestUtils.setupMockGenerator(state, {
        generateAssignmentTarget: vi.fn().mockReturnValue(target),
      });
    };

    it("computes a link whose operands share the bounds in its own helper", () => {
      targeting("digit");
      const ctx = createMockContext({
        identifiers: ["digit"],
        cnxOp: "-<-",
        cOp: "-=",
        generatedValue: "1U",
        isCompound: true,
        atomic: null,
        plannedOverflow: null,
        plannedBounds: reduced("sub", "0U", "9U"),
      });

      expect(AssignmentClassifier.classify(ctx)).toBe(
        AssignmentKind.OVERFLOW_HELPER,
      );
      expect(getHandler(AssignmentKind.OVERFLOW_HELPER)!(ctx)).toBe(
        "digit = cnx_wrap_bounds_sub_u8(digit, 1U, 0U, 9U);",
      );
    });

    it("narrows a saturated link into the place's bounds", () => {
      targeting("circle");
      const ctx = createMockContext({
        identifiers: ["circle"],
        generatedValue: "m",
        plannedOverflow: OverflowHelper.of("clamp", "+", "u8", null, false),
        plannedBounds: narrowed("10U", "20U"),
      });

      expect(getHandler(AssignmentKind.OVERFLOW_HELPER)!(ctx)).toBe(
        "circle = cnx_wrap_bounds_u8(cnx_clamp_add_u8(circle, m), 10U, 20U);",
      );
    });

    it("narrows plain C arithmetic, which has no helper", () => {
      targeting("digit");
      const ctx = createMockContext({
        identifiers: ["digit"],
        cnxOp: "|<-",
        cOp: "|=",
        generatedValue: "8U",
        isCompound: true,
        atomic: null,
        plannedOverflow: null,
        plannedBounds: narrowed("0U", "9U"),
      });

      expect(AssignmentClassifier.classify(ctx)).toBe(
        AssignmentKind.OVERFLOW_HELPER,
      );
      expect(getHandler(AssignmentKind.OVERFLOW_HELPER)!(ctx)).toBe(
        "digit = cnx_wrap_bounds_u8(digit | 8U, 0U, 9U);",
      );
    });

    it("reaches an element whose subscript has a side effect once", () => {
      targeting("digits[next()]");
      const ctx = createMockContext({
        identifiers: ["digits"],
        generatedValue: "k",
        targetIndexHasSideEffect: true,
        plannedOverflow: null,
        plannedBounds: reduced("add", "0U", "9U"),
      });

      expect(getHandler(AssignmentKind.OVERFLOW_HELPER)!(ctx)).toContain(
        "{ volatile uint8_t* cnx_tmp0 = &digits[next()]; *cnx_tmp0 = cnx_wrap_bounds_add_u8(*cnx_tmp0, k, 0U, 9U); }",
      );
    });

    it("writes an atomic's new value from the value it read", () => {
      targeting("ticks");
      const generateAtomicRMW = vi.fn().mockReturnValue("loop");
      HandlerTestUtils.setupMockGenerator(state, {
        generateAtomicRMW,
        generateAssignmentTarget: vi.fn().mockReturnValue("ticks"),
      });
      const ctx = createMockContext({
        identifiers: ["ticks"],
        plannedOverflow: null,
        plannedBounds: reduced("add", "0U", "9U"),
      });

      expect(getHandler(AssignmentKind.ATOMIC_RMW)!(ctx)).toBe("loop");
      const [, , , , helper, result] = generateAtomicRMW.mock.calls[0];
      expect(helper).toBeNull();
      expect(result("__old", "+", "__operand")).toBe(
        "cnx_wrap_bounds_add_u8(__old, __operand, 0U, 9U)",
      );
    });
  });

  describe("atomic clamp decision (#1668)", () => {
    const getHandler = () =>
      specialHandlers.find(([kind]) => kind === AssignmentKind.ATOMIC_RMW)?.[1];

    it.each([
      ["an integer value", false, "cnx_clamp_add_u32"],
      ["a floating value", true, null],
    ])(
      "passes the classifier's clamp helper for %s",
      (_label, floating, expected) => {
        HandlerTestUtils.declareTypes(state, [
          [
            "counter",
            { baseType: "u32", isAtomic: true, overflowBehavior: "clamp" },
          ],
        ]);
        const generateAtomicRMW = vi.fn().mockReturnValue("atomic");
        HandlerTestUtils.setupMockGenerator(state, {
          generateAtomicRMW,
          generateAssignmentTarget: vi.fn().mockReturnValue("counter"),
        });
        const ctx = createMockContext({}, floating ? FLOATING : undefined);

        getHandler()!(ctx);

        expect(generateAtomicRMW).toHaveBeenCalledWith(
          "counter",
          "+=",
          "1",
          PLANNED_ATOMIC,
          expected,
          null,
        );
      },
    );
  });
});
