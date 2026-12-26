/**
 * Basic formatting tests for the cnx Prettier plugin
 */

import CnxFormatter from "./CnxFormatter";

describe("cnx Prettier Plugin", () => {
  describe("Variable declarations", () => {
    it("should format variable declarations with proper spacing", async () => {
      const input = "u32 x<-5;";
      const expected = "u32 x <- 5;\n";
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should handle the mut modifier", async () => {
      const input = "volatile mut u8 count<-0;";
      const expected = "volatile mut u8 count <- 0;\n";
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should keep mut on a parameter and a for variable", async () => {
      const input =
        "void bump(mut u32 v){for(mut u32 i<-0;i<2;i+<-1){v<-v+1;}}";
      const expected = `void bump(mut u32 v) {
    for (mut u32 i <- 0; i < 2; i +<- 1) {
        v <- v + 1;
    }
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    // cnx rejects some of these words, or some of them together, but not before
    // they are parsed. No committed file has `const mut`, `const wrap` or
    // `volatile const`, and their look is kept here
    it.each([
      [
        "variable",
        "atomic   volatile const mut clamp u8 grid[2] [3]<-y;",
        "atomic volatile const mut clamp u8 grid[2][3] <- y;\n",
      ],
      [
        "parameter",
        "void f(const   mut wrap u8 grid[2] [3]) {}",
        "void f(const mut wrap u8 grid[2][3]) {}\n",
      ],
      [
        "loop variable",
        "void f() {\n    for (atomic volatile mut clamp u8 i[2] [3]<-y;;) {}\n}",
        "void f() {\n    for (atomic volatile mut clamp u8 i[2][3] <- y; ; ) {}\n}\n",
      ],
      [
        "variable without `mut`",
        "const   wrap u8 level<-1;",
        "const wrap u8 level <- 1;\n",
      ],
      [
        "parameter without `mut`",
        "void f(const   wrap u8 level) {}",
        "void f(const wrap u8 level) {}\n",
      ],
    ])("spaces each modifier of a %s", (_kind, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });

  describe("Functions", () => {
    it("should format function declarations with same-line braces", async () => {
      const input = "void main(){}";
      const expected = "void main() {}\n";
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should indent function body with 4 spaces", async () => {
      const input = "void main(){u32 x<-1;}";
      const expected = `void main() {
    u32 x <- 1;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should space an ADR-044 modifier on a return type", async () => {
      const input = "wrap u8 ring(){return 255;}";
      const expected = `wrap u8 ring() {
    return 255;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should space an ADR-044 modifier inside a cast", async () => {
      const input = "void f(){u16 r<-(clamp u16)w+(u16)w;}";
      const expected = `void f() {
    u16 r <- (clamp u16)w + (u16)w;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should format function parameters", async () => {
      const input = "u32 add(u32 a,u32 b){return a+b;}";
      const expected = `u32 add(u32 a, u32 b) {
    return a + b;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Control flow", () => {
    it("should format if statements with blocks", async () => {
      const input = "void test(){if(x>5){y<-1;}}";
      const expected = `void test() {
    if (x > 5) {
        y <- 1;
    }
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should preserve single-statement if without braces", async () => {
      const input = "void test(){if(x>5)return 1;}";
      const expected = `void test() {
    if (x > 5) return 1;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should format for loops with blocks", async () => {
      const input = "void test(){for(u32 i<-0;i<10;i+<-1){sum+<-i;}}";
      const expected = `void test() {
    for (u32 i <- 0; i < 10; i +<- 1) {
        sum +<- i;
    }
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Scopes", () => {
    it("should format scope declarations", async () => {
      const input =
        "scope Motor{mut u8 speed<-0;public void setSpeed(u8 s){this.speed<-s;}}";
      const expected = `scope Motor {
    mut u8 speed <- 0;
    public void setSpeed(u8 s) {
        this.speed <- s;
    }
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Comments", () => {
    it("should preserve line comments", async () => {
      const input = `// This is a comment
u32 x <- 5;`;
      const result = await CnxFormatter.format(input);
      expect(result).toContain("// This is a comment");
    });

    it("should preserve block comments", async () => {
      const input = `/* Block comment */
u32 x <- 5;`;
      const result = await CnxFormatter.format(input);
      expect(result).toContain("/* Block comment */");
    });
  });

  describe("Structs", () => {
    it("should format struct declarations", async () => {
      const input = "struct Point{u32 x;u32 y;}";
      const expected = `struct Point {
    u32 x;
    u32 y;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("keeps a field's overflow modifier (#1411)", async () => {
      const input = "struct Reading{u8 level;clamp u8 peak;wrap u8[2] sums;}";
      const expected = `struct Reading {
    u8 level;
    clamp u8 peak;
    wrap u8[2] sums;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Enums", () => {
    it("should format enum declarations", async () => {
      const input = "enum Color{RED<-0,GREEN<-1,BLUE<-2}";
      const expected = `enum Color {
    RED <- 0,
    GREEN <- 1,
    BLUE <- 2
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Bitmap declarations", () => {
    it("spaces the enum a field holds from its name (#2583)", async () => {
      const input =
        "bitmap8 Pair{GpioMode MODE0[2],Pins.Mode MODE1[2],global.Speed SPEED[2],Reserved[2]}";
      const expected = `bitmap8 Pair {
    GpioMode MODE0[2],
    Pins.Mode MODE1[2],
    global.Speed SPEED[2],
    Reserved[2]
}
`;
      const once = await CnxFormatter.format(input);
      expect(once).toBe(expected);
      expect(await CnxFormatter.format(once)).toBe(expected);
    });
  });

  describe("Register declarations", () => {
    it("keeps a commented member list stable across runs (ADR-072)", async () => {
      const input = `register GpioPort {
    /// Data
    0x00 rw u32 DR,
    /// Direction
    0x04 rw u32 GDIR,

    0x08 ro u32 PSR,
}
`;
      const once = await CnxFormatter.format(input);
      expect(once).toBe(input);
      expect(await CnxFormatter.format(once)).toBe(input);
    });
  });

  describe("Array dimensions", () => {
    it("should preserve empty array dimensions in parameters", async () => {
      const input = "u32 main(string args[]){return 0;}";
      const expected = `u32 main(string args[]) {
    return 0;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should preserve sized array dimensions in parameters", async () => {
      const input = "void process(u8 data[10]){return;}";
      const expected = `void process(u8 data[10]) {
    return;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });

    it("should handle multi-dimensional arrays", async () => {
      const input = "void matrix(u32 m[3][3]){return;}";
      const expected = `void matrix(u32 m[3][3]) {
    return;
}
`;
      expect(await CnxFormatter.format(input)).toBe(expected);
    });
  });

  describe("Nested templates", () => {
    it("keeps the space that stops >> lexing as a right shift", async () => {
      const input = "Container<Pair<Element, Element> > nestedPair;";
      const result = await CnxFormatter.format(input);
      // `>>` would lex as a shift operator, making the output unparseable.
      expect(result).not.toContain(">>");
      expect(result).toContain("Element> >");
      // The strongest form of the assertion: the output must re-parse.
      await expect(CnxFormatter.format(result)).resolves.toBe(result);
    });
  });

  describe("Comment placement", () => {
    it("keeps a trailing comment on its own statement", async () => {
      const input = "u32 f() {\n    return 1; // one\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("return 1; // one");
    });

    it("does not migrate a comment across an operator", async () => {
      const input = "u32 f() {\n    return 1 /* c */ + 2;\n}\n";
      const once = await CnxFormatter.format(input);
      expect(once).toContain("1 /* c */ + 2");
      expect(await CnxFormatter.format(once)).toBe(once);
    });

    it("keeps a comment before a closing brace inside the block", async () => {
      const input = "u32 f() {\n    u32 a <- 1;\n    // done\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("    // done\n}");
    });
  });

  describe("Comments the review found being lost (#1372)", () => {
    it("keeps a comment anchored to a bit-range comma", async () => {
      const input =
        "u32 main() {\n    u32 v <- flags[0, /* width */ 4];\n    return 0;\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("flags[0, /* width */ 4]");
    });

    it("keeps a comment anchored to a bit-range comma in a write position", async () => {
      const input = "void main() {\n    flags[0, /* width */ 4] <- 3;\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("flags[0, /* width */ 4]");
    });

    it("does not merge two line comments in an argument list", async () => {
      const input =
        "void main() {\n    helper(\n        1, // first\n        2 // second\n    );\n}\n";
      const result = await CnxFormatter.format(input);
      // A flat layout deferred both to the same newline, nesting the second
      // comment inside the first: `helper(1, 2); // first // second`.
      expect(result).toContain("// first");
      expect(result).toContain("// second");
      expect(result).not.toContain("// first // second");
      expect(await CnxFormatter.format(result)).toBe(result);
    });

    it("keeps a comment on a struct initializer trailing comma", async () => {
      const input =
        "struct Point { u32 x; u32 y; }\nvoid main() {\n    Point p <- {\n        x: 10,\n        y: 20, // the last one\n    };\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("// the last one");
      expect(await CnxFormatter.format(result)).toBe(result);
    });

    it("keeps a comment on an array initializer trailing comma", async () => {
      const input =
        "void main() {\n    u8[3] a <- [\n        1,\n        2,\n        3, // last element\n    ];\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("// last element");
      expect(await CnxFormatter.format(result)).toBe(result);
    });

    it("is idempotent for a block comment after an opening brace", async () => {
      // The classification used to depend on where the formatter put the line
      // breaks, so pass 2 read this comment as leading rather than trailing.
      for (const input of [
        "enum EColor { /* colors */ RED <- 0, GREEN, BLUE }\n",
        "struct P { /* 2D */ u32 x; u32 y; }\n",
        "void main() { /* body */ u32 x <- 1; }\n",
        "enum EColor { RED, GREEN /* last */ }\n",
      ]) {
        const once = await CnxFormatter.format(input);
        expect(await CnxFormatter.format(once)).toBe(once);
      }
    });

    it("does not synthesize a register-member comma the author omitted", async () => {
      const input = "register GpioPort {\n    0x00 rw u32 moder\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toContain("0x00 rw u32 moder");
      expect(result).not.toContain("0x00,");
    });

    it("keeps every register-member comma and its trailing comment", async () => {
      const input =
        "register GpioPort {\n    0x00 rw u32 DR, // data\n    0x18 w1c u32 ISR,\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toBe(input);
    });

    it("formats an offset group stably (ADR-072)", async () => {
      const input =
        "register Uart {\n    0x00 {\n        ro u8 RBR, // read\n        wo u8 THR,\n    },\n    0x05 ro u8 LSR,\n}\n";
      const result = await CnxFormatter.format(input);
      expect(result).toBe(input);
      expect(await CnxFormatter.format(result)).toBe(input);
    });
  });

  describe("Blank line preservation", () => {
    it("should preserve blank lines between statements in blocks", async () => {
      const input = `void test() {
    u32 a <- 1;

    u32 b <- 2;
}`;
      const result = await CnxFormatter.format(input);
      // Should have a blank line between the two variable declarations
      expect(result).toContain("u32 a <- 1;\n\n    u32 b <- 2;");
    });

    it("should not add blank lines where none exist", async () => {
      const input = `void test() {
    u32 a <- 1;
    u32 b <- 2;
}`;
      const result = await CnxFormatter.format(input);
      // Should have only single newline between statements
      expect(result).toContain("u32 a <- 1;\n    u32 b <- 2;");
    });
  });

  // `prettier --write` saves whatever the plugin returns, so a text that cnx
  // cannot read has to be refused. Each of these has a single mistake
  describe("Text that cnx rejects", () => {
    it.each([
      [
        "a number too many",
        "u8 a <- 5 5;",
        "extraneous input '5' expecting ';'",
        10,
      ],
      [
        "a character that no token has",
        "u8 a$ <- 5;",
        "token recognition error at: '$'",
        4,
      ],
    ])(
      "is refused for %s, where cnx sees it",
      async (_what, code, why, column) => {
        const error = await CnxFormatter.format(code).then(
          (written) => ({ message: `it wrote ${written}`, loc: null }),
          (refusal) => refusal,
        );

        expect(error.message.split("\n")[0]).toBe(why);
        expect(error.loc).toEqual({ start: { line: 1, column } });
      },
    );
  });

  // No committed file holds one of these, though cnx accepts them all
  describe("Forms without a fixture", () => {
    it.each([
      [
        "a directive other than #include that ends the file",
        "\n#pragma target host\n\n",
        "#pragma target host\n",
      ],
      // No text of `npm run format:fidelity` has code there either
      [
        "code on the line of a directive",
        "#ifdef FAST #endif u8 a;",
        "#ifdef FAST\n#endif\nu8 a;\n",
      ],
      [
        "code behind a comment on the line of a directive",
        "#ifdef FAST\n#endif /* why */ u8 a;",
        "#ifdef FAST\n#endif /* why */\nu8 a;\n",
      ],
      ["a scope without members", "scope Motor{\n}", "scope Motor {}\n"],
      ["a struct without members", "struct Marker{\n}", "struct Marker {}\n"],
      [
        "two dimensions behind the name of a member",
        "struct Grid {\n    u8 cells[2] [3] ;\n}",
        "struct Grid {\n    u8 cells[2][3];\n}\n",
      ],
      [
        "`volatile` in front of `clamp`",
        "volatile   clamp u8 level<-1;",
        "volatile clamp u8 level <- 1;\n",
      ],
      [
        "the same two of a loop variable",
        "void f() {\n    for (volatile   clamp u8 i<-0;i<3;) {}\n}",
        "void f() {\n    for (volatile clamp u8 i <- 0; i < 3; ) {}\n}\n",
      ],
      [
        "`atomic` in front of `wrap`, of a loop variable",
        "void f() {\n    for (atomic   wrap u8 i<-0;i<3;) {\n        i +<- 1;\n    }\n}",
        "void f() {\n    for (atomic wrap u8 i <- 0; i < 3; ) {\n        i +<- 1;\n    }\n}\n",
      ],
    ])("lays out %s", (_form, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });
});
