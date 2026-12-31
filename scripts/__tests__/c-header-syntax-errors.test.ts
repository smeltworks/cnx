/**
 * `HeaderParser.parseC` hides a header's syntax errors, so a construct the
 * grammar has no rule for is read by error recovery, and nothing says so. These
 * hold inline assembly to the grammar's rules.
 */
import { describe, expect, it } from "vitest";

import CHeaderSyntaxErrors from "../utils/CHeaderSyntaxErrors";

describe("CHeaderSyntaxErrors", () => {
  it("counts none in a header the grammar reads", () => {
    expect(
      CHeaderSyntaxErrors.count(
        "struct Reading { int value; };\nint next(void);",
      ),
    ).toBe(0);
  });

  it("counts what the parser rejects", () => {
    expect(CHeaderSyntaxErrors.count("int next(void;")).toBeGreaterThan(0);
  });

  it("counts what the lexer rejects", () => {
    expect(CHeaderSyntaxErrors.count("int next(void); `")).toBe(1);
  });

  describe("inline assembly", () => {
    const assemblyWords = ["asm", "__asm__", "__asm"];

    it.each([
      ["a statement", 'void pause(void) { @("nop"); }'],
      [
        "a statement with operands",
        'void pause(void) { @("" : : : "memory"); }',
      ],
      ["a volatile statement", 'void pause(void) { @ volatile("nop"); }'],
      [
        "a __volatile__ statement",
        'void pause(void) { @ __volatile__("nop"); }',
      ],
      ["a __volatile statement", 'void pause(void) { @ __volatile("nop"); }'],
      ["an inline statement", 'void pause(void) { @ inline("nop"); }'],
      ["an __inline__ statement", 'void pause(void) { @ __inline__("nop"); }'],
      ["an __inline statement", 'void pause(void) { @ __inline("nop"); }'],
      [
        "a statement with two qualifiers",
        'void pause(void) { @ volatile inline("nop"); }',
      ],
      [
        "a statement that jumps",
        'void pause(void) { @ goto("jmp %l0" : : : : done); done: ; }',
      ],
      [
        "a statement with named operands",
        'int pause(int in) { int out; @("mov %[in], %[out]" : [out] "=r"(out) : [in] "r"(in)); return out; }',
      ],
      [
        "a statement with two operands in one part",
        'void pause(int a, int b) { @("nop" : : "r"(a), "r"(b) : "cc", "memory"); }',
      ],
      ["a label behind a function", 'int first(int a) @("real_first");'],
      ["a label behind a variable", 'extern int counter @("real_counter");'],
      ["assembly between declarations", 'int first(int a);\n@("nop");'],
      ["a label that is a macro", "int first(int a) @(LABEL);"],
      ["a label that a macro starts", 'int first(int a) @(PREFIX "first");'],
      ["a label that a macro ends", 'int counts[2] @("_" NAME(counts));'],
      ["a template that a macro ends", 'void wait(void) { @("nop" END(1)); }'],
      ["a template that is a macro", "void wait(void) { @(TEMPLATE); }"],
      ["a macro with no arguments", 'void wait(void) { @("nop" END()); }'],
    ])("%s is read by a rule of the grammar", (_what, header) => {
      for (const word of assemblyWords) {
        expect([
          word,
          CHeaderSyntaxErrors.count(header.replaceAll("@", word)),
        ]).toEqual([word, 0]);
      }
    });

    it("assembly with no template is an error", () => {
      for (const word of assemblyWords) {
        expect([
          word,
          CHeaderSyntaxErrors.count(
            `void pause(void) { ${word} volatile(); }`,
          ) > 0,
        ]).toEqual([word, true]);
      }
    });

    it.each([
      ["a function", "int asm(void);"],
      ["a member", "struct Line { int asm; int after; };"],
      ["a parameter", "int twice(int asm) { return asm + asm; }"],
      ["a function that is called", "void run(void) { asm(); }"],
      ["a struct", "struct asm { int value; };"],
      ["a union", "union asm { int value; };"],
      ["an enum", "enum asm { VALUE };"],
      ["a struct, behind a comment,", "struct /* tag */ asm { int value; };"],
      [
        "a struct, behind an attribute,",
        "struct __attribute__((packed)) asm { int value; };",
      ],
      [
        "a struct, behind two attributes,",
        "struct __attribute__((packed)) __attribute__((aligned(4))) asm { int value; };",
      ],
      [
        "a type, in front of a qualifier,",
        "typedef unsigned char asm;\nasm volatile read_value(void);",
      ],
      [
        "a function, called in an array's size,",
        'int asm(const char *text);\nvoid apply(int values[asm("pattern")]);',
      ],
      [
        "a function, called for a value,",
        'int run(void) { int code = asm("pattern"); return asm("pattern"); }',
      ],
    ])("%s named asm, as C99 allows, is read as a name", (_what, header) => {
      expect(CHeaderSyntaxErrors.count(header)).toBe(0);
    });

    it.each([
      ["a label", 'int first(int a) other("real_first");'],
      ["a statement", 'void pause(void) { other volatile("nop"); }'],
      ["assembly between declarations", 'other volatile("nop");'],
    ])("no other name starts %s", (_what, header) => {
      expect(CHeaderSyntaxErrors.count(header)).toBeGreaterThan(0);
      expect(CHeaderSyntaxErrors.count(header.replace("other", "asm"))).toBe(0);
    });

    it.each([
      ["on its word's line", "asm { table: .long 0 }"],
      ["on the next line", "asm\n{ table: .long 0 }"],
      ["behind a tab", "asm\t{ table: .long 0 }"],
      ["behind a comment", "asm /* data */ { table: .long 0 }"],
      ["behind a comment to the line's end", "asm // data\n{ table: .long 0 }"],
      ["below a comment that ends in struct", "// the struct\nasm { .long 0 }"],
      ["behind a comment that ends in union", "/* union */ asm { .long 0 }"],
      [
        "below a directive that ends in enum",
        "\n#define K enum\nasm { .long 0 }",
      ],
    ])("a block of assembly %s is not read as C", (_where, block) => {
      expect(CHeaderSyntaxErrors.count(`void pause(void) { ${block} }`)).toBe(
        0,
      );
    });

    it("a name that starts with asm is read as a name", () => {
      expect(
        CHeaderSyntaxErrors.count(
          "extern int asmCount;\nint asm_version(void) { return asmCount; }",
        ),
      ).toBe(0);
    });
  });
});
