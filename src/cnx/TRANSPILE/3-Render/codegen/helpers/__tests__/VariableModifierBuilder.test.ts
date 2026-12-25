import { describe, expect, it } from "vitest";
import VariableModifierBuilder from "../VariableModifierBuilder";

/** #1428: each test states the run's mode; the builder has no default. */
const C_RUN = { cppMode: false };
const CPP_RUN = { cppMode: true };

describe("VariableModifierBuilder", () => {
  describe("build", () => {
    it("returns empty modifiers when no modifiers present", () => {
      const ctx = {
        mut: true,
        atomic: false,
        volatile: false,
      };

      const result = VariableModifierBuilder.build(ctx, true, C_RUN);

      expect(result.const).toBe("");
      expect(result.volatile).toBe("");
      expect(result.extern).toBe("");
    });

    it("returns const modifier when present", () => {
      const ctx = {
        mut: false,
        atomic: false,
        volatile: false,
      };

      const result = VariableModifierBuilder.build(ctx, true, C_RUN);

      expect(result.const).toBe("const ");
    });

    it("returns atomic as volatile when present", () => {
      const ctx = {
        mut: true,
        atomic: true,
        volatile: false,
      };

      const result = VariableModifierBuilder.build(ctx, true, C_RUN);

      expect(result.volatile).toBe("volatile ");
    });

    it("returns volatile modifier when present", () => {
      const ctx = {
        mut: true,
        atomic: false,
        volatile: true,
      };

      const result = VariableModifierBuilder.build(ctx, true, C_RUN);

      expect(result.volatile).toBe("volatile ");
    });

    it("does not return extern for const at file scope in C mode (MISRA 8.5)", () => {
      // MISRA Rule 8.5: External object/function shall be declared once in one file only.
      // A file-scope declaration is always a DEFINITION -- one written with no
      // initializer is zero-initialized -- so the extern declaration comes from
      // the header and the .c file must not duplicate it.
      const ctx = {
        mut: false,
        atomic: false,
        volatile: false,
      };

      const result = VariableModifierBuilder.build(ctx, false, C_RUN);

      expect(result.extern).toBe("");
    });

    it("returns extern for const at file scope in C++ mode (Issue #525)", () => {
      // In C++, const at file scope has internal linkage by default.
      // extern is needed for cross-file access, even for definitions.
      const ctx = {
        mut: false,
        atomic: false,
        volatile: false,
      };

      // A definition in C++ mode SHOULD have extern for external linkage
      const result = VariableModifierBuilder.build(ctx, false, CPP_RUN);

      expect(result.extern).toBe("extern ");
    });

    it("does not return extern for a read-only pointer, whose const is the pointee's (ADR-071)", () => {
      const ctx = { mut: false, atomic: false, volatile: false };

      const result = VariableModifierBuilder.build(ctx, false, CPP_RUN, true);

      expect(result.const).toBe("const ");
      expect(result.extern).toBe("");
    });

    it("does not return extern for const inside function body", () => {
      const ctx = {
        mut: false,
        atomic: false,
        volatile: false,
      };

      const result = VariableModifierBuilder.build(ctx, true, C_RUN);

      expect(result.extern).toBe("");
    });

    it("renders atomic and volatile together as one volatile (ADR-049)", () => {
      const result = VariableModifierBuilder.build(
        { mut: true, atomic: true, volatile: true },
        true,
        C_RUN,
      );

      expect(VariableModifierBuilder.toPrefix(result)).toBe("volatile ");
    });
  });

  describe("isCVolatile", () => {
    it.each([
      [false, false, false],
      [true, false, true],
      [false, true, true],
      [true, true, true],
    ])(
      "atomic %s, volatile %s is C volatile: %s (ADR-049)",
      (atomic, volatile, expected) => {
        expect(VariableModifierBuilder.isCVolatile({ atomic, volatile })).toBe(
          expected,
        );
      },
    );
  });

  describe("buildSimple", () => {
    it("returns const and volatile, never extern", () => {
      const ctx = {
        mut: false,
        atomic: true,
        volatile: false,
      };

      const result = VariableModifierBuilder.buildSimple(ctx);

      // ADR-071: a read-only binding is C's `const`
      expect(result.const).toBe("const ");
      expect(result.volatile).toBe("volatile ");
      expect(result).not.toHaveProperty("extern");
    });

    it("gives a `mut` binding no const", () => {
      const result = VariableModifierBuilder.buildSimple({
        mut: true,
        atomic: false,
        volatile: false,
      });

      expect(result.const).toBe("");
    });
  });

  describe("toPrefix", () => {
    it("combines all modifiers into prefix string", () => {
      const modifiers = {
        const: "const ",
        volatile: "volatile ",
        extern: "extern ",
      };

      const result = VariableModifierBuilder.toPrefix(modifiers);

      expect(result).toBe("extern const volatile ");
    });

    it("returns empty string for empty modifiers", () => {
      const modifiers = {
        const: "",
        volatile: "",
        extern: "",
      };

      const result = VariableModifierBuilder.toPrefix(modifiers);

      expect(result).toBe("");
    });
  });
});
