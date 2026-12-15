import { describe, expect, it } from "vitest";

import MacroExpansions from "../MacroExpansions";

describe("MacroExpansions.of (Devin, #2746)", () => {
  it("a name the expanded code holds nowhere was expanded at every use", () => {
    const written =
      "#define SLOT payload[4]\ntypedef struct { uint8_t SLOT; } Packet;";
    const expanded = "typedef struct { uint8_t payload[4]; } Packet;";
    const names = MacroExpansions.of(written, expanded);
    expect(names.get("SLOT")).toBe("everywhere");
    // NEGATIVE CONTROL: a name the code holds as often after as before
    expect(names.has("Packet")).toBe(false);
    expect(names.has("uint8_t")).toBe(false);
  });

  it("a name the expanded code holds as often as the header writes it was expanded nowhere", () => {
    const written = "typedef struct { uint8_t SLOT; } Packet;";
    expect(MacroExpansions.of(written, written).has("SLOT")).toBe(false);
  });

  it("a name expanded at one use and not another was expanded in part", () => {
    const written =
      "struct A { uint8_t SLOT; };\n#define SLOT payload[4]\nstruct B { uint8_t SLOT; };";
    const expanded =
      "struct A { uint8_t SLOT; };\n\nstruct B { uint8_t payload[4]; };";
    expect(MacroExpansions.of(written, expanded).get("SLOT")).toBe("in-part");
  });

  it("counts no name inside a directive, a comment, a literal or a number", () => {
    const written = [
      "#ifndef SLOT_H",
      "#define SLOT_H \\",
      "  CONTINUED",
      "/* SLOT in a block comment */",
      "// SLOT in a line comment",
      'const char* text = "SLOT";',
      "char c = 'S';",
      "int mask = 0x1Fu;",
      "uint8_t SLOT;",
    ].join("\n");
    const expanded = [
      'const char* text = "SLOT";',
      "char c = 'S';",
      "int mask = 0x1Fu;",
      "uint8_t SLOT;",
    ].join("\n");
    expect(MacroExpansions.of(written, expanded).size).toBe(0);
  });

  it("reads a header written with CRLF line ends as one with LF", () => {
    const written = "#define SLOT payload\r\nuint8_t SLOT;\r\n";
    expect(MacroExpansions.of(written, "uint8_t payload;").get("SLOT")).toBe(
      "everywhere",
    );
  });
});
