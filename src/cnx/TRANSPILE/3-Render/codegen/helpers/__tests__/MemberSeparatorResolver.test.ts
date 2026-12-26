/**
 * Unit tests for MemberSeparatorResolver
 *
 * Tests the logic for determining member access separators.
 */

import { describe, it, expect, vi } from "vitest";
import MemberSeparatorResolver from "../MemberSeparatorResolver";
import type IMemberSeparatorDeps from "../../types/IMemberSeparatorDeps";
import type ISeparatorContext from "../../types/ISeparatorContext";
import type IRootHolding from "../../types/IRootHolding";

// How a root is held, as `memberAccessChain.rootHolding` answers it
const NOT_HELD: IRootHolding = {
  isStructParam: false,
  forcePointerSemantics: false,
  isPointerLocal: false,
  registerLayout: null,
};
const STRUCT_PARAM: IRootHolding = { ...NOT_HELD, isStructParam: true };
const POINTER_LOCAL: IRootHolding = { ...NOT_HELD, isPointerLocal: true };

// Which step of its chain a member is, as the walk of a target answers it
const ROOT_STEP = { appliesToRoot: true, throughHeaderPointer: false };
const LATER_STEP = { appliesToRoot: false, throughHeaderPointer: false };

describe("MemberSeparatorResolver", () => {
  // Helper to create mock dependencies
  function createMockDeps(
    overrides: Partial<IMemberSeparatorDeps> = {},
  ): IMemberSeparatorDeps {
    return {
      isKnownScope: vi.fn(() => false),
      isCppScopeSymbol: vi.fn(() => false),
      isKnownRegister: vi.fn(() => false),
      memberCName: vi.fn(
        (scopePath: string, name: string) => `${scopePath}__${name}`,
      ),
      registerMemberCName: vi.fn(
        (registerCName: string, member: string) =>
          `${registerCName}__${member}`,
      ),
      rootMemberSeparator: vi.fn((): "." | "->" => "->"),
      registerMemberPath: vi.fn((): string | undefined => undefined),
      ...overrides,
    };
  }

  // Helper to create separator context
  function createContext(
    overrides: Partial<ISeparatorContext> = {},
  ): ISeparatorContext {
    return {
      isCrossScope: false,
      holding: NOT_HELD,
      isScopedRegister: false,
      ...overrides,
    };
  }

  describe("buildContext", () => {
    it("should detect cross-scope access for known scopes", () => {
      const deps = createMockDeps({
        isKnownScope: vi.fn(() => true),
      });

      const ctx = MemberSeparatorResolver.buildContext(
        {
          firstId: "Motor",
          hasGlobal: true,
          hasThis: false,
          currentScopePath: "",
          holding: NOT_HELD,
        },
        deps,
      );

      expect(ctx.isCrossScope).toBe(true);
    });

    it("should detect cross-scope access for known registers", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn(() => true),
      });

      const ctx = MemberSeparatorResolver.buildContext(
        {
          firstId: "GPIO7",
          hasGlobal: true,
          hasThis: false,
          currentScopePath: "",
          holding: NOT_HELD,
        },
        deps,
      );

      expect(ctx.isCrossScope).toBe(true);
    });

    it("should build scoped register name when using this prefix", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn((name) => name === "Motor__CONTROL_REG"),
      });

      const ctx = MemberSeparatorResolver.buildContext(
        {
          firstId: "CONTROL_REG",
          hasGlobal: false,
          hasThis: true,
          currentScopePath: "Motor",
          holding: NOT_HELD,
        },
        deps,
      );

      expect(ctx.isScopedRegister).toBe(true);
    });

    it("should not build scoped register name without this prefix", () => {
      const deps = createMockDeps();

      const ctx = MemberSeparatorResolver.buildContext(
        {
          firstId: "CONTROL_REG",
          hasGlobal: false,
          hasThis: false,
          currentScopePath: "Motor",
          holding: NOT_HELD,
        },
        deps,
      );

      expect(ctx.isScopedRegister).toBe(false);
    });

    it("should preserve the holding", () => {
      const deps = createMockDeps();

      const ctx = MemberSeparatorResolver.buildContext(
        {
          firstId: "point",
          hasGlobal: false,
          hasThis: false,
          currentScopePath: "",
          holding: STRUCT_PARAM,
        },
        deps,
      );

      expect(ctx.holding).toBe(STRUCT_PARAM);
    });
  });

  describe("C++ paths (#1695)", () => {
    // A C++ header's `namespace SeaDash { namespace Gauge { extern Reading cfg; } }`
    const cppScopes = new Set(["SeaDash", "SeaDash::Gauge"]);
    const cppDeps = (): IMemberSeparatorDeps =>
      createMockDeps({
        isCppScopeSymbol: vi.fn((name: string) => cppScopes.has(name)),
        // A namespace is a known scope too (#1656); `::` must win over it
        isKnownScope: vi.fn(() => true),
      });

    it("joins a namespace's member with ::", () => {
      const sep = MemberSeparatorResolver.step(
        ROOT_STEP,
        ["SeaDash", "cfg"],
        "SeaDash",
        createContext(),
        cppDeps(),
      );

      expect(sep).toEqual({ kind: "access", separator: "::" });
    });

    it("keeps :: through a nested namespace", () => {
      const sep = MemberSeparatorResolver.step(
        LATER_STEP,
        ["SeaDash", "Gauge", "cfg"],
        "SeaDash::Gauge",
        createContext(),
        cppDeps(),
      );

      expect(sep).toEqual({ kind: "access", separator: "::" });
    });

    it("joins a member of a namespace variable with .", () => {
      const sep = MemberSeparatorResolver.step(
        LATER_STEP,
        ["SeaDash", "Gauge", "cfg", "value"],
        "SeaDash::Gauge::cfg",
        createContext(),
        cppDeps(),
      );

      expect(sep).toEqual({ kind: "access", separator: "." });
    });

    it("continues the path only while the owner names a C++ scope", () => {
      const deps = cppDeps();

      expect(MemberSeparatorResolver.continuesCppPath("SeaDash", deps)).toBe(
        true,
      );
      expect(
        MemberSeparatorResolver.continuesCppPath("SeaDash::read()", deps),
      ).toBe(false);
    });
  });

  describe("firstStep", () => {
    it("should return -> for struct param in C mode", () => {
      const deps = createMockDeps({
        rootMemberSeparator: vi.fn((): "." | "->" => "->"),
      });
      const ctx = createContext({ holding: STRUCT_PARAM });

      const sep = MemberSeparatorResolver.firstStep(
        ["point"],
        "point",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "->" });
    });

    it("should return . for struct param in C++ mode", () => {
      const deps = createMockDeps({
        rootMemberSeparator: vi.fn((): "." | "->" => "."),
      });
      const ctx = createContext({ holding: STRUCT_PARAM });

      const sep = MemberSeparatorResolver.firstStep(
        ["point"],
        "point",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "." });
    });

    // Issue #895: whether a callback-promoted parameter is a pointer in C++ is
    // the root-holding helper's decision -- the one the read path reads too --
    // so the holding is handed over, not overridden here. #1760 review: a
    // local #895 made a pointer is held too, and took `.` on the pointer.
    it.each<[string, IRootHolding]>([
      ["a struct parameter", STRUCT_PARAM],
      [
        "a callback-promoted parameter",
        { ...STRUCT_PARAM, forcePointerSemantics: true },
      ],
      ["a local #895 made a pointer", POINTER_LOCAL],
    ])("hands %s's holding to the separator helper", (_label, holding) => {
      const deps = createMockDeps();
      const ctx = createContext({ holding });

      MemberSeparatorResolver.firstStep(["f"], "f", ctx, deps);

      expect(deps.rootMemberSeparator).toHaveBeenCalledWith(holding);
    });

    it("asks no helper for a root that is not held", () => {
      const deps = createMockDeps();
      MemberSeparatorResolver.firstStep(["p"], "p", createContext(), deps);
      expect(deps.rootMemberSeparator).not.toHaveBeenCalled();
    });

    it("should return _ for cross-scope access", () => {
      const deps = createMockDeps();
      const ctx = createContext({ isCrossScope: true });

      const sep = MemberSeparatorResolver.firstStep(
        ["Motor", "speed"],
        "Motor",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "scope-member", cName: "Motor__speed" });
    });

    it("should return _ for global register member access", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn(() => true),
      });
      const ctx = createContext({ isCrossScope: true });

      const sep = MemberSeparatorResolver.firstStep(
        ["GPIO7", "DR"],
        "GPIO7",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "register-member", cName: "GPIO7__DR" });
    });

    it("should return _ for a known scope, with or without global.", () => {
      // #1322: the visibility check that used to be asserted here is E0436
      // in pass 2.1; the separator only spells the C name.
      const deps = createMockDeps({
        isKnownScope: vi.fn(() => true),
      });
      const ctx = createContext({ isCrossScope: true });

      const sep = MemberSeparatorResolver.firstStep(
        ["Motor", "speed"],
        "Motor",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "scope-member", cName: "Motor__speed" });
    });

    it("should return _ for scoped register access", () => {
      const deps = createMockDeps();
      const ctx = createContext({ isScopedRegister: true });

      const sep = MemberSeparatorResolver.firstStep(
        ["CONTROL_REG", "SPEED"],
        "Motor__CONTROL_REG",
        ctx,
        deps,
      );

      expect(sep).toEqual({
        kind: "register-member",
        cName: "Motor__CONTROL_REG__SPEED",
      });
    });

    it("should return . for normal struct field access", () => {
      const deps = createMockDeps();
      const ctx = createContext();

      const sep = MemberSeparatorResolver.firstStep(
        ["point"],
        "point",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "." });
    });
  });

  describe("subsequentStep", () => {
    it("reads a field of a register member as a field access (#2116)", () => {
      // GPIO7.DR.SET: DR is the register member, SET a bitmap field of it
      const deps = createMockDeps({
        isKnownRegister: vi.fn((name) => name === "GPIO7"),
      });

      const sep = MemberSeparatorResolver.subsequentStep(
        ["GPIO7", "DR", "SET"],
        "GPIO7__DR",
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "." });
    });

    it("should return _ when chain so far is a register", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn((name) => name === "GPIO7__DR"),
      });

      const sep = MemberSeparatorResolver.subsequentStep(
        ["GPIO7", "DR", "SET"],
        "GPIO7__DR",
        deps,
      );

      expect(sep).toEqual({ kind: "register-member", cName: "GPIO7__DR__SET" });
    });

    it("should return _ when scoped register name is a register", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn((name) => name === "Motor__CONTROL_REG"),
      });

      const sep = MemberSeparatorResolver.subsequentStep(
        ["CONTROL_REG", "SPEED"],
        "Motor__CONTROL_REG",
        deps,
      );

      expect(sep).toEqual({
        kind: "register-member",
        cName: "Motor__CONTROL_REG__SPEED",
      });
    });

    it("should return . for non-register subsequent access", () => {
      const deps = createMockDeps();

      const sep = MemberSeparatorResolver.subsequentStep(
        ["config", "network", "port"],
        "config",
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "." });
    });
  });

  describe("step (dispatch)", () => {
    it("should dispatch to firstStep for the root's step", () => {
      const deps = createMockDeps({
        isCppScopeSymbol: vi.fn((name: string) => name === "SeaDash"),
      });
      const ctx = createContext();

      const sep = MemberSeparatorResolver.step(
        ROOT_STEP,
        ["SeaDash"],
        "SeaDash",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "::" });
    });

    // #1609: `uart.SR` on a header's `uart_ref uart`, and a later step
    it.each([
      ["the root", ROOT_STEP],
      ["a later step", LATER_STEP],
    ])("reaches a member of a header's pointer with ->, at %s", (_at, op) => {
      const sep = MemberSeparatorResolver.step(
        { ...op, throughHeaderPointer: true },
        ["uart", "SR"],
        "uart",
        createContext(),
        createMockDeps(),
      );

      expect(sep).toEqual({ kind: "access", separator: "->" });
    });

    it("should dispatch to subsequentStep for a later step", () => {
      const deps = createMockDeps({
        isKnownRegister: vi.fn(() => true),
      });
      const ctx = createContext();

      const sep = MemberSeparatorResolver.step(
        LATER_STEP, // not first op
        ["GPIO7", "DR"],
        "GPIO7",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "register-member", cName: "GPIO7__DR" });
    });
  });

  describe("priority ordering", () => {
    it("should prioritize C++ access over struct param", () => {
      const deps = createMockDeps({
        isCppScopeSymbol: vi.fn(() => true),
        rootMemberSeparator: vi.fn((): "." | "->" => "->"),
      });
      const ctx = createContext({
        holding: STRUCT_PARAM,
      });

      const sep = MemberSeparatorResolver.step(
        ROOT_STEP,
        ["obj"],
        "obj",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "::" });
      expect(deps.rootMemberSeparator).not.toHaveBeenCalled();
    });

    it("should prioritize struct param over cross-scope", () => {
      const deps = createMockDeps({
        rootMemberSeparator: vi.fn((): "." | "->" => "->"),
      });
      const ctx = createContext({
        holding: STRUCT_PARAM,
        isCrossScope: true,
      });

      const sep = MemberSeparatorResolver.firstStep(
        ["point"],
        "point",
        ctx,
        deps,
      );

      expect(sep).toEqual({ kind: "access", separator: "->" });
    });
  });
  describe("join (#2116)", () => {
    it("renders a scope member as the C name its step carries", () => {
      expect(
        MemberSeparatorResolver.join(
          "Motor",
          { kind: "scope-member", cName: "Motor__speed" },
          "speed",
        ),
      ).toBe("Motor__speed");
    });

    it("renders a register member as the C name its step carries", () => {
      expect(
        MemberSeparatorResolver.join(
          "Motor__CTRL",
          { kind: "register-member", cName: "Motor__CTRL__EN" },
          "EN",
        ),
      ).toBe("Motor__CTRL__EN");
    });

    it("keeps a C operator between the two for any other step", () => {
      expect(
        MemberSeparatorResolver.join(
          "p",
          { kind: "access", separator: "->" },
          "x",
        ),
      ).toBe("p->x");
    });
  });

  it("calls a cross-scope register access a register member", () => {
    const deps = createMockDeps({ isKnownRegister: vi.fn(() => true) });
    const ctx = createContext({ isCrossScope: true });

    expect(
      MemberSeparatorResolver.firstStep(["GPIO7", "DR"], "GPIO7", ctx, deps),
    ).toEqual({ kind: "register-member", cName: "GPIO7__DR" });
  });
});
