import { describe, it, expect } from "vitest";
import StringUtils from "../StringUtils";
import type TStringValueForm from "../../types/TStringValueForm";
import type TRenderedStringPart from "../../types/TRenderedStringPart";
import ReservedCnxName from "../ReservedCnxName";

// ========================================================================
// copy
// ========================================================================
describe("StringUtils.copy", () => {
  it("calls the copy helper with an unsigned capacity", () => {
    expect(StringUtils.copy("str", '"hello"', 64)).toBe(
      'cnx_string_copy(str, "hello", 64U);',
    );
  });

  it("copies into a rendered target as given", () => {
    expect(StringUtils.copy("config->name", "value", 32)).toBe(
      "cnx_string_copy(config->name, value, 32U);",
    );
  });
});

// ========================================================================
// build
// ========================================================================
describe("StringUtils.build", () => {
  it("copies the first part in and appends the second (#1902)", () => {
    expect(
      StringUtils.build("result", 64, [
        { kind: "whole", code: '"Hello"' },
        { kind: "whole", code: '" World"' },
      ]),
    ).toEqual([
      'cnx_string_copy(result, "Hello", 64U);',
      "{",
      "    const uint32_t cnx_used = (uint32_t) strlen(result);",
      '    cnx_string_copy(&result[cnx_used], " World", 64U - cnx_used);',
      "}",
    ]);
  });

  it("appends every later part of a longer concatenation (#1954)", () => {
    expect(
      StringUtils.build("buf", 12, [
        { kind: "whole", code: "a" },
        { kind: "whole", code: "b" },
        { kind: "whole", code: "c" },
      ]),
    ).toEqual([
      "cnx_string_copy(buf, a, 12U);",
      "{",
      "    const uint32_t cnx_used = (uint32_t) strlen(buf);",
      "    cnx_string_copy(&buf[cnx_used], b, 12U - cnx_used);",
      "}",
      "{",
      "    const uint32_t cnx_used = (uint32_t) strlen(buf);",
      "    cnx_string_copy(&buf[cnx_used], c, 12U - cnx_used);",
      "}",
    ]);
  });

  it("extracts a lone substring", () => {
    expect(
      StringUtils.build("t", 8, [
        { kind: "substring", source: "s", start: "1", length: 2 },
      ]),
    ).toEqual(["cnx_string_copy(t, s + 1, 2U);"]);
  });

  it("appends a substring part by its length, bounded by the space left", () => {
    expect(
      StringUtils.build("t", 8, [
        { kind: "substring", source: "a", start: "0", length: 2 },
        { kind: "substring", source: "b", start: "1", length: 1 },
      ]),
    ).toEqual([
      "cnx_string_copy(t, a + 0, 2U);",
      "{",
      "    const uint32_t cnx_used = (uint32_t) strlen(t);",
      "    cnx_string_copy(&t[cnx_used], b + 1, ((8U - cnx_used) < 1U) ? (8U - cnx_used) : 1U);",
      "}",
    ]);
  });
});

// ========================================================================
// substring
// ========================================================================
describe("StringUtils.substring", () => {
  it("copies a literal count of characters from the start offset", () => {
    expect(StringUtils.substring("part", "source", "5", 10)).toEqual([
      "cnx_string_copy(part, source + 5, 10U);",
    ]);
  });
});

// ========================================================================
// literalLength
// ========================================================================
describe("StringUtils.literalLength", () => {
  it("counts simple string without escapes", () => {
    expect(StringUtils.literalLength('"hello"')).toBe(5);
  });

  it("counts empty string", () => {
    expect(StringUtils.literalLength('""')).toBe(0);
  });

  it("counts newline escape as 1 character", () => {
    expect(StringUtils.literalLength('"hello\\n"')).toBe(6);
  });

  it("counts tab escape as 1 character", () => {
    expect(StringUtils.literalLength('"a\\tb"')).toBe(3);
  });

  it("counts backslash escape as 1 character", () => {
    expect(StringUtils.literalLength('"a\\\\b"')).toBe(3);
  });

  it("counts quote escape as 1 character", () => {
    expect(StringUtils.literalLength('"say \\"hi\\""')).toBe(8);
  });

  // #2484 review: C reads up to three octal digits and every hex digit
  it.each([
    ['"\\012"', 1],
    ['"\\0a"', 2],
    ['"\\1234"', 2],
    ['"\\x41"', 1],
    ['"\\x41g"', 2],
  ])("counts %s as C does", (literal, length) => {
    expect(StringUtils.literalLength(literal as string)).toBe(length);
  });

  it("counts multiple escapes correctly", () => {
    expect(StringUtils.literalLength('"\\n\\t\\r"')).toBe(3);
  });

  it("handles mixed content", () => {
    expect(StringUtils.literalLength('"line1\\nline2"')).toBe(11);
  });
});

describe("StringUtils.characterAt", () => {
  it("is the C character literal of a one-character string literal", () => {
    expect(StringUtils.characterAt('"x"', 0)).toBe("'x'");
    expect(StringUtils.characterAt('"\\n"', 0)).toBe("'\\n'");
    expect(StringUtils.characterAt('"\\""', 0)).toBe("'\\\"'");
  });

  it("escapes a single quote", () => {
    expect(StringUtils.characterAt('"\'"', 0)).toBe("'\\''");
  });

  it("is the terminator for an empty literal", () => {
    expect(StringUtils.characterAt('""', 0)).toBe("'\\0'");
  });

  it("is each character of a literal, an escape counted as one", () => {
    expect(StringUtils.characterAt('"AB"', 1)).toBe("'B'");
    expect(StringUtils.characterAt('"a\\nb"', 1)).toBe("'\\n'");
    expect(StringUtils.characterAt('"a\\nb"', 2)).toBe("'b'");
  });

  it("is the terminator past the literal's end", () => {
    expect(StringUtils.characterAt('"A"', 1)).toBe("'\\0'");
  });

  // #2484 review: an octal or hex escape is one character, all its digits
  it("keeps every digit of an octal or hex escape", () => {
    expect(StringUtils.characterAt('"\\101"', 0)).toBe("'\\101'");
    expect(StringUtils.characterAt('"\\x41B"', 0)).toBe("'\\x41B'");
    expect(StringUtils.characterAt('"\\0129"', 1)).toBe("'9'");
  });
});

// ========================================================================
// usesCopyHelper
// ========================================================================
describe("StringUtils.usesCopyHelper", () => {
  const whole: TRenderedStringPart = { kind: "whole", code: "a" };
  const substring: TRenderedStringPart = {
    kind: "substring",
    source: "s",
    start: "0",
    length: 2,
  };
  // Each form with the lines it lowers to: a copy is `copy`, and a substring
  // or a concatenation is `build`. The literal row is a declaration's direct
  // initializer only; a literal assigned or written into a struct field goes
  // through `copy`, and FilePlanner.planStringCopies counts those separately
  const cases: ReadonlyArray<{
    name: string;
    form: TStringValueForm;
    lowering: readonly string[];
  }> = [
    {
      name: "literal declaration",
      form: { kind: "literal" } as TStringValueForm,
      lowering: ['char t[9] = "abc";'],
    },
    {
      name: "copy",
      form: { kind: "copy" } as TStringValueForm,
      lowering: [StringUtils.copy("t", "a", 8)],
    },
    {
      name: "substring",
      form: { kind: "substring" } as TStringValueForm,
      lowering: StringUtils.build("t", 8, [substring]),
    },
    {
      name: "whole + whole concat",
      form: {
        kind: "concat",
        parts: [{ kind: "whole" }, { kind: "whole" }],
      } as unknown as TStringValueForm,
      lowering: StringUtils.build("t", 8, [whole, whole]),
    },
    {
      name: "substring + whole concat",
      form: {
        kind: "concat",
        parts: [{ kind: "substring" }, { kind: "whole" }],
      } as unknown as TStringValueForm,
      lowering: StringUtils.build("t", 8, [substring, whole]),
    },
  ];

  it.each(cases)(
    "reports the helper exactly when the $name lowering calls it (#1902)",
    ({ form, lowering }) => {
      const callsHelper = lowering.some((line) =>
        line.includes(`${ReservedCnxName.STRING_COPY_HELPER}(`),
      );
      expect(StringUtils.usesCopyHelper(form)).toBe(callsHelper);
    },
  );
});

describe("StringUtils.decoded (#2117)", () => {
  it.each([
    ["plain text", "a%d", "a%d"],
    ["a hex escape", String.raw`\x25i`, "%i"],
    ["a hex escape whose digits run on", String.raw`\x41g`, "Ag"],
    ["an octal escape of at most three digits", String.raw`\1011`, "A1"],
    ["an escaped backslash", String.raw`\\x`, String.raw`\x`],
    ["a simple escape", String.raw`\"q`, '"q'],
    ["a NUL, where C stops reading", String.raw`a\0b`, "a"],
    ["a trailing backslash", "a\\", "a\\"],
  ])("decodes %s", (_label, text, expected) => {
    expect(StringUtils.decoded(text)).toBe(expected);
  });
});
