/**
 * #2275 (ADR-016): the C of one scope, written once from every block that
 * declares a part of it.
 */

import { describe, it, expect } from "vitest";
import ScopeText from "../ScopeText";
import type IScopeBlockLines from "../../types/IScopeBlockLines";
import type IScopeTypeLines from "../../types/IScopeTypeLines";
import type IScopeStorageLines from "../../types/IScopeStorageLines";

const block = (over: Partial<IScopeBlockLines> = {}): IScopeBlockLines => ({
  comments: [],
  typedefs: [],
  types: [],
  prototypes: [],
  variables: [],
  privateFunctions: [],
  publicFunctions: [],
  ...over,
});

/** One type of a scope, as a line named for it */
const type = (
  kind: IScopeTypeLines["kind"],
  name: string,
  rank = 0,
): IScopeTypeLines => ({
  kind,
  cName: name,
  rank,
  lines: [`/* ${name} ${kind} */`],
});

/** One variable of a scope as a line, with its place among the variables */
const variable = (
  line: string,
  rank: number | null = 0,
): IScopeStorageLines => ({
  rank,
  lines: [line],
});

/** A block that declares one of everything, each line named for `name` */
const full = (name: string): IScopeBlockLines =>
  block({
    types: [type("enum", name)],
    prototypes: [`/* ${name} prototype */`],
    variables: [variable(`/* ${name} variable */`)],
    privateFunctions: ["", `/* ${name} private */`],
    publicFunctions: ["", `/* ${name} public */`],
  });

const codeOf = (...blocks: IScopeBlockLines[]): string[] =>
  ScopeText.whole("Winch", blocks).code.split("\n");

describe("ScopeText (the C of one scope)", () => {
  it("names the scope in the line above it", () => {
    expect(ScopeText.banner("Winch")).toBe("/* Scope: Winch */");
  });

  it("writes one block as its types, its private declarations, its variables, then its functions, private before public", () => {
    expect(codeOf(full("drum"))).toEqual([
      "/* Scope: Winch */",
      "",
      "/* drum enum */",
      "",
      ScopeText.PRIVATE_PROTOTYPES_NOTE,
      "/* drum prototype */",
      "",
      "/* drum variable */",
      "",
      "/* drum private */",
      "",
      "/* drum public */",
      "",
    ]);
  });

  it("writes every block as one, each kind of line in block order, under the note that says why", () => {
    expect(codeOf(full("drum"), full("brake"))).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "",
      "/* drum enum */",
      "/* brake enum */",
      "",
      ScopeText.PRIVATE_PROTOTYPES_NOTE,
      "/* drum prototype */",
      "/* brake prototype */",
      "",
      "/* drum variable */",
      "/* brake variable */",
      "",
      "/* drum private */",
      "",
      "/* brake private */",
      "",
      "/* drum public */",
      "",
      "/* brake public */",
      "",
    ]);
  });

  it("writes the types of every block by kind, as a header does: enums, bitmaps, then structs", () => {
    const written = codeOf(
      block({ types: [type("struct", "drum"), type("bitmap", "drum")] }),
      block({ types: [type("struct", "brake"), type("enum", "brake")] }),
    );

    expect(written.slice(2, 8)).toEqual([
      "",
      "/* brake enum */",
      "/* drum bitmap */",
      "/* drum struct */",
      "/* brake struct */",
      "",
    ]);
  });

  it("writes each struct after every struct it holds, whatever block declares it (ADR-030)", () => {
    // 1.4 ranked them: `pawl` is held by `drum`, and declared in a block below
    const written = codeOf(
      block({ types: [type("struct", "drum", 2), type("struct", "cable", 0)] }),
      block({ types: [type("struct", "pawl", 1)] }),
    );

    expect(written.slice(3, 6)).toEqual([
      "/* cable struct */",
      "/* pawl struct */",
      "/* drum struct */",
    ]);
  });

  it("writes each variable after every variable it is declared from, whatever block declares it (ADR-030)", () => {
    // 1.4 ranked them: `total` is declared from `part`, which is declared
    // from `count` in the block below
    const written = codeOf(
      block({
        variables: [
          variable("/* total variable */", 2),
          variable("/* part variable */", 1),
        ],
      }),
      block({ variables: [variable("/* count variable */", 0)] }),
    );

    expect(written.slice(2, 5)).toEqual([
      "/* count variable */",
      "/* part variable */",
      "/* total variable */",
    ]);
  });

  it("leaves a register where it stands among the variables, which has no place in their order", () => {
    const written = codeOf(
      block({
        variables: [
          variable("/* total variable */", 1),
          variable("/* control register */", null),
          variable("/* count variable */", 0),
        ],
      }),
    );

    expect(written.slice(1, 4)).toEqual([
      "/* count variable */",
      "/* control register */",
      "/* total variable */",
    ]);
  });

  it("writes every line of a variable with it where it moves", () => {
    const written = codeOf(
      block({
        variables: [
          { rank: 1, lines: ["/* total note */", "/* total variable */"] },
          { rank: 0, lines: ["/* count note */", "/* count variable */"] },
        ],
      }),
    );

    expect(written.slice(1, 5)).toEqual([
      "/* count note */",
      "/* count variable */",
      "/* total note */",
      "/* total variable */",
    ]);
  });

  it("keeps the enums and the bitmaps in the order the blocks declare them", () => {
    const written = codeOf(
      block({ types: [type("enum", "drum"), type("enum", "cable")] }),
      block({ types: [type("enum", "pawl")] }),
    );

    expect(written.slice(3, 6)).toEqual([
      "/* drum enum */",
      "/* cable enum */",
      "/* pawl enum */",
    ]);
  });

  it("writes the callback typedefs of a block another file's C holds under the scope's types and above its functions (ADR-029)", () => {
    const hold = {
      name: "Winch__hold",
      text: "typedef void (*Winch__hold_fp)(void);",
    };
    const written = codeOf(
      block({ types: [type("struct", "drum")] }),
      block({
        typedefs: [hold],
        types: [type("enum", "brake")],
        prototypes: ["static void Winch__hold(void);"],
        variables: [variable("int Winch__turns = 0;")],
      }),
    );

    expect(written).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "",
      "/* brake enum */",
      "/* drum struct */",
      "",
      hold.text,
      "",
      ScopeText.PRIVATE_PROTOTYPES_NOTE,
      "static void Winch__hold(void);",
      "",
      "int Winch__turns = 0;",
      "",
    ]);
  });

  it("leaves one blank line under the callback typedefs where no private declaration follows them", () => {
    const hold = {
      name: "Winch__hold",
      text: "typedef void (*Winch__hold_fp)(void);",
    };

    expect(
      codeOf(
        block({
          typedefs: [hold],
          variables: [variable("int Winch__turns = 0;")],
        }),
      ),
    ).toEqual([
      "/* Scope: Winch */",
      hold.text,
      "",
      "int Winch__turns = 0;",
      "",
    ]);
    expect(
      codeOf(
        block({ typedefs: [hold], publicFunctions: ["", "/* run */"] }),
        block(),
      ),
    ).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "",
      hold.text,
      "",
      "/* run */",
      "",
    ]);
  });

  it("writes the comments above a later block above its first type", () => {
    const written = codeOf(
      block({ types: [type("struct", "drum")] }),
      block({ comments: ["// The brake"], types: [type("struct", "brake")] }),
    );

    expect(written.slice(2, 6)).toEqual([
      "",
      "/* drum struct */",
      "// The brake",
      "/* brake struct */",
    ]);
  });

  it("writes no note above one block: it is the scope as it was declared", () => {
    expect(codeOf(full("drum"))).not.toContain(ScopeText.MERGED_NOTE);
  });

  it("writes no note and no blank line for a scope with no private function", () => {
    expect(
      codeOf(block({ variables: [variable("int Winch__turns = 0;")] })),
    ).toEqual(["/* Scope: Winch */", "int Winch__turns = 0;", ""]);
  });

  it("writes the private declarations straight under the banner of one block that has no type", () => {
    expect(
      codeOf(
        block({
          prototypes: ["static void Winch__hold(void);"],
          variables: [variable("int Winch__turns = 0;")],
        }),
      ).slice(0, 5),
    ).toEqual([
      "/* Scope: Winch */",
      ScopeText.PRIVATE_PROTOTYPES_NOTE,
      "static void Winch__hold(void);",
      "",
      "int Winch__turns = 0;",
    ]);
  });

  it("leaves a blank line between the note that the blocks are one and the private declarations", () => {
    expect(
      codeOf(
        block({ prototypes: ["static void Winch__hold(void);"] }),
        block(),
      ).slice(0, 5),
    ).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "",
      ScopeText.PRIVATE_PROTOTYPES_NOTE,
      "static void Winch__hold(void);",
    ]);
  });

  it("leaves one blank line under the private declarations, whether a variable or a function follows", () => {
    const prototypes = ["static void Winch__hold(void);"];
    const beforeVariable = codeOf(
      block({ prototypes, variables: [variable("int Winch__turns = 0;")] }),
    );
    const beforeFunction = codeOf(
      block({ prototypes, privateFunctions: ["", "/* hold */"] }),
    );

    expect(beforeVariable.slice(2)).toEqual([
      "static void Winch__hold(void);",
      "",
      "int Winch__turns = 0;",
      "",
    ]);
    expect(beforeFunction.slice(2)).toEqual([
      "static void Winch__hold(void);",
      "",
      "/* hold */",
      "",
    ]);
  });

  it("returns the comments above the first block as those above the scope", () => {
    const written = ScopeText.whole("Winch", [
      block({
        comments: ["// The winch"],
        variables: [variable("/* variable */")],
      }),
    ]);

    expect(written.comments).toEqual(["// The winch"]);
    expect(written.code).not.toContain("// The winch");
  });

  it("writes the comments above a later block above its first line", () => {
    const written = ScopeText.whole("Winch", [
      block({ variables: [variable("/* drum variable */")] }),
      block({
        comments: ["// The brake"],
        variables: [variable("/* brake variable */")],
        publicFunctions: ["", "/* brake public */"],
      }),
    ]);

    expect(written.comments).toEqual([]);
    expect(written.code.split("\n")).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "/* drum variable */",
      "// The brake",
      "/* brake variable */",
      "",
      "/* brake public */",
      "",
    ]);
  });

  it("keeps the comments above a later block with its first variable, where that variable moves", () => {
    const written = ScopeText.whole("Winch", [
      block({ variables: [variable("/* drum variable */", 1)] }),
      block({
        comments: ["// The brake"],
        variables: [variable("/* brake variable */", 0)],
      }),
    ]);

    expect(written.code.split("\n").slice(2, 5)).toEqual([
      "// The brake",
      "/* brake variable */",
      "/* drum variable */",
    ]);
  });

  it("writes the comments above a later block of functions under the blank line that stands above its first function", () => {
    const written = ScopeText.whole("Winch", [
      block({ publicFunctions: ["", "/* drum public */"] }),
      block({
        comments: ["// The brake"],
        publicFunctions: ["", "/* brake public */"],
      }),
    ]);

    expect(written.code.split("\n")).toEqual([
      "/* Scope: Winch */",
      ScopeText.MERGED_NOTE,
      "",
      "/* drum public */",
      "",
      "// The brake",
      "/* brake public */",
      "",
    ]);
  });

  it("returns the comments above a later block that declares nothing as those above the scope", () => {
    const written = ScopeText.whole("Winch", [
      block({
        comments: ["// The drum"],
        variables: [variable("/* variable */")],
      }),
      block({ comments: ["// Nothing yet"] }),
    ]);

    expect(written.comments).toEqual(["// The drum", "// Nothing yet"]);
  });
});
