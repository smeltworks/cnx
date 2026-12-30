/**
 * #2275 (ADR-016): the C of one scope, written once from every block that
 * declares a part of it.
 */

import { describe, it, expect } from "vitest";
import ScopeText from "../ScopeText";
import type IScopeBlockLines from "../../types/IScopeBlockLines";

const block = (over: Partial<IScopeBlockLines> = {}): IScopeBlockLines => ({
  comments: [],
  types: [],
  prototypes: [],
  variables: [],
  privateFunctions: [],
  publicFunctions: [],
  ...over,
});

/** A block that declares one of everything, each line named for `name` */
const full = (name: string): IScopeBlockLines =>
  block({
    types: [`/* ${name} type */`],
    prototypes: [`/* ${name} prototype */`],
    variables: [`/* ${name} variable */`],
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
      "/* drum type */",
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
      "/* drum type */",
      "/* brake type */",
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

  it("writes no note above one block: it is the scope as it was declared", () => {
    expect(codeOf(full("drum"))).not.toContain(ScopeText.MERGED_NOTE);
  });

  it("writes no note and no blank line for a scope with no private function", () => {
    expect(codeOf(block({ variables: ["int Winch__turns = 0;"] }))).toEqual([
      "/* Scope: Winch */",
      "int Winch__turns = 0;",
      "",
    ]);
  });

  it("writes the private declarations straight under the banner of one block that has no type", () => {
    expect(
      codeOf(
        block({
          prototypes: ["static void Winch__hold(void);"],
          variables: ["int Winch__turns = 0;"],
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
      block({ prototypes, variables: ["int Winch__turns = 0;"] }),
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
      block({ comments: ["// The winch"], variables: ["/* variable */"] }),
    ]);

    expect(written.comments).toEqual(["// The winch"]);
    expect(written.code).not.toContain("// The winch");
  });

  it("writes the comments above a later block above its first line", () => {
    const written = ScopeText.whole("Winch", [
      block({ variables: ["/* drum variable */"] }),
      block({
        comments: ["// The brake"],
        variables: ["/* brake variable */"],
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
      block({ comments: ["// The drum"], variables: ["/* variable */"] }),
      block({ comments: ["// Nothing yet"] }),
    ]);

    expect(written.comments).toEqual(["// The drum", "// Nothing yet"]);
  });
});
