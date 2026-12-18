/**
 * Whether 1.2 reads a header expanded because of a macro it defines (#945,
 * #2745): one it calls, or an object-like one that writes a parameter's type.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import HeaderParser from "../HeaderParser";
import OwnMacroUse from "../OwnMacroUse";
import EHeaderLanguage from "../../1-Discover/types/EHeaderLanguage";

function needsExpansion(
  text: string,
  language: EHeaderLanguage = EHeaderLanguage.C,
): boolean {
  return OwnMacroUse.needsExpansion(text, language);
}

describe("OwnMacroUse", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("a parameter's type an object-like macro writes", () => {
    it("expands a parameter list a macro writes", () => {
      expect(
        needsExpansion(
          `#define HAND_ARGS const Point *p\nint hand_value(HAND_ARGS);\n`,
        ),
      ).toBe(true);
    });

    it("expands a parameter whose type a macro names", () => {
      expect(
        needsExpansion(`#define BYTE unsigned char\nvoid put(BYTE value);\n`),
      ).toBe(true);
      expect(
        needsExpansion(`#define NODE struct node\nvoid visit(NODE *n);\n`),
      ).toBe(true);
    });

    it("expands a function definition's", () => {
      expect(
        needsExpansion(
          `#define HAND_ARGS const Point *p\nstatic inline int hand_value(HAND_ARGS) { return 0; }\n`,
        ),
      ).toBe(true);
    });

    it("expands a function pointer type's", () => {
      expect(
        needsExpansion(
          `#define HAND_ARGS const Point *p\ntypedef int (*hand_fn)(HAND_ARGS);\n`,
        ),
      ).toBe(true);
    });

    it("expands a C++ method's, in a class in a namespace", () => {
      expect(
        needsExpansion(
          `#define HAND_ARGS const Point &p\nnamespace geo {\nclass Hand {\npublic:\n  int value(HAND_ARGS);\n};\n}\n`,
          EHeaderLanguage.Cpp,
        ),
      ).toBe(true);
    });

    // NEGATIVE CONTROLS: the compiler and the parser read these alike
    it("leaves a macro read as a value, without parsing", () => {
      const parse = vi.spyOn(HeaderParser, "parseC");
      expect(
        needsExpansion(
          `#define SIZE 4\nextern int table[SIZE];\nvoid fill(int value);\n`,
        ),
      ).toBe(false);
      expect(parse).not.toHaveBeenCalled();
    });

    it("does not parse for a macro a function's body names", () => {
      const parse = vi.spyOn(HeaderParser, "parseC");
      expect(
        needsExpansion(
          `#define SIZE 4\nstatic inline int fill(int value) { return clamp(value, (SIZE)); }\n`,
        ),
      ).toBe(false);
      expect(
        needsExpansion(
          `#define SIZE 4\nstatic inline int fill(int value) /* clamped */ { return clamp(value, (SIZE)); }\n`,
        ),
      ).toBe(false);
      expect(parse).not.toHaveBeenCalled();
    });

    it("does not parse for a macro an initializer names", () => {
      const parse = vi.spyOn(HeaderParser, "parseC");
      expect(
        needsExpansion(
          `#define SIZE 4\nstatic const int table[] = { (SIZE), 2 };\n`,
        ),
      ).toBe(false);
      expect(parse).not.toHaveBeenCalled();
    });

    // Review of #2745: both questions are asked of the text a compile meets,
    // the only text the caller hands over, so a skipped branch's parameter
    // (`#ifdef OLD_API` / `int hand_value(HAND_ARGS);`) is not in it
    it("leaves an object-like macro the text a compile meets does not use", () => {
      expect(needsExpansion(`#define HAND_ARGS const Point *p\n`)).toBe(false);
    });

    it("leaves a typedef a macro builds, which ADR-044's E0955 names", () => {
      expect(
        needsExpansion(
          `#define VENDOR_INT unsigned short\ntypedef VENDOR_INT vendor_count_t;\nvoid count(vendor_count_t n);\n`,
        ),
      ).toBe(false);
    });

    it("leaves a parameter typed by a macro another header defines", () => {
      expect(needsExpansion(`void put(BYTE value);\n`)).toBe(false);
    });

    it("reads no function-like macro's bare name as a use", () => {
      // No `(` follows `F`, so the compiler does not expand it either
      expect(needsExpansion(`#define F(x) x\nvoid g(F v);\n`)).toBe(false);
    });

    it("leaves an assembler header unread", () => {
      expect(
        needsExpansion(
          `#define HAND_ARGS const Point *p\nint hand_value(HAND_ARGS);\n`,
          EHeaderLanguage.Assembler,
        ),
      ).toBe(false);
    });

    it("does not parse a header whose only macro is its guard", () => {
      const parse = vi.spyOn(HeaderParser, "parseC");
      expect(
        needsExpansion(
          `#ifndef G_H\n#define G_H\nvoid f(int value);\n#endif /* G_H */\n`,
        ),
      ).toBe(false);
      expect(parse).not.toHaveBeenCalled();
    });
  });

  describe("a macro the header calls (#945)", () => {
    it("expands a header that calls its own macro", () => {
      expect(
        needsExpansion(
          `#define DECLARE_BUFFER(name) unsigned char name[4]\nDECLARE_BUFFER(generated);\n`,
        ),
      ).toBe(true);
    });

    it("expands one that calls it through an alias", () => {
      expect(
        needsExpansion(
          `#define DECLARE_BUFFER(name) unsigned char name[4]\n#define DECL DECLARE_BUFFER\nDECL(generated);\n`,
        ),
      ).toBe(true);
    });

    // NEGATIVE CONTROL
    it("leaves a macro that is only defined", () => {
      expect(
        needsExpansion(`#define SENSOR_SCALE(x) ((x) * 2)\nint scale;\n`),
      ).toBe(false);
    });

    it("reads a comment a directive carries onto a later line as the directive's", () => {
      expect(
        needsExpansion(
          `#define CALL_ME(x) x\n#if 1 /* this comment, and so this directive,\n   goes on: CALL_ME(1) */\n#endif\nint value;\n`,
        ),
      ).toBe(false);
    });
  });
});
