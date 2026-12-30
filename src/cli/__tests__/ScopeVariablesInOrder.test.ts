import { describe, expect, it } from "vitest";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-030): a scope declares its variables in any order, and the C
 * defines each after every variable it is declared from. Through a real run,
 * so the order 1.4 decided is the order the C has.
 */
describe("the variables of a scope, each after what it is declared from (#2275)", () => {
  function transpile(
    cppMode: boolean,
    ...lines: string[]
  ): Promise<ITranspilerResult> {
    return new Transpiler(
      { input: "", outDir: "", target: "host", cppRequired: cppMode },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source: lines.join("\n"),
      sourcePath: "/virtual/order.cnx",
      workingDir: "/virtual",
    });
  }

  const messagesOf = (result: ITranspilerResult): string[] =>
    result.errors.map((error) => error.message);

  const codeOf = (result: ITranspilerResult): string => result.files[0].code;

  /** The lines of `code` that define one of `names`, in the order C has them */
  function definedIn(code: string, names: readonly string[]): string[] {
    return code
      .split("\n")
      .flatMap((line) => names.filter((name) => line.includes(` ${name} =`)))
      .filter((name, index, all) => all.indexOf(name) === index);
  }

  const STRUCTS = [
    "scope Sail {",
    "    public struct Luff {",
    "        u32 length;",
    "    }",
    "    public struct Batten {",
    "        Luff luff;",
    "    }",
  ];

  it.each([
    ["C", false],
    ["C++", true],
  ])(
    "defines a struct after the struct it is declared from, declared below it, in %s",
    async (_language, cppMode) => {
      const result = await transpile(
        cppMode,
        ...STRUCTS,
        "    public Batten batten <- { luff: spare };",
        "    public Batten viaThis <- { luff: this.spare };",
        "    public Batten viaScope <- { luff: global.Sail.spare };",
        "    public Luff spare <- { length: 7 };",
        "    public Luff aside <- { length: 1 };",
        "}",
      );

      expect(messagesOf(result)).toEqual([]);
      expect(
        definedIn(codeOf(result), [
          "Sail__batten",
          "Sail__viaThis",
          "Sail__viaScope",
          "Sail__spare",
          "Sail__aside",
        ]),
      ).toEqual([
        "Sail__spare",
        "Sail__batten",
        "Sail__viaThis",
        "Sail__viaScope",
        "Sail__aside",
      ]);
    },
  );

  it("keeps the order of the source where no variable is declared from one below it", async () => {
    // NEGATIVE CONTROL: nothing moves that does not have to
    const result = await transpile(
      false,
      ...STRUCTS,
      "    public Luff spare <- { length: 7 };",
      "    public Luff aside <- { length: 1 };",
      "    public Batten batten <- { luff: spare };",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    expect(
      definedIn(codeOf(result), ["Sail__batten", "Sail__spare", "Sail__aside"]),
    ).toEqual(["Sail__spare", "Sail__aside", "Sail__batten"]);
  });

  it("leaves a register where it stands among the variables that move round it", async () => {
    const result = await transpile(
      false,
      "scope Board {",
      "    public u32 total <- count + 1;",
      "    register ControlBlock {",
      "        0x00 rw u32 DR,",
      "    }",
      "    ControlBlock Control(0x40000000);",
      "    public u32 count <- 2;",
      "    public void set() {",
      "        Control.DR <- total;",
      "    }",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    const code = codeOf(result);
    const places = [
      "Board__count =",
      "#define Board__Control__DR",
      "Board__total =",
    ].map((needle) => code.indexOf(needle));
    expect(places.every((place) => place !== -1)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
  });

  it("takes the scope's variable under a file's variable of that name, and gives the value of the one below", async () => {
    const result = await transpile(
      false,
      "u32 N <- 4;",
      "scope S {",
      "    public u32 M <- N;",
      "    public u32 fromFile <- global.N;",
      "    public u32 N <- 10;",
      "}",
    );

    expect(messagesOf(result)).toEqual([]);
    const code = codeOf(result);
    expect(code).toContain("const uint32_t S__M = 10U;");
    expect(code).toContain("const uint32_t S__fromFile = 4U;");
    expect(definedIn(code, ["S__M", "S__fromFile", "S__N"])).toEqual([
      "S__N",
      "S__M",
      "S__fromFile",
    ]);
  });

  it("refuses a variable declared from itself, at each name on the way round and at no other", async () => {
    const result = await transpile(
      false,
      "scope Keel {",
      "    public u32 scarf <- bolt + 1;",
      "    public u32 bolt <- scarf + 1;",
      "    public u32 beside <- scarf + 1;",
      "    public u32 fine <- 3;",
      "}",
    );

    expect(
      result.errors.map(
        (error) => `${error.line} ${/E\d{4}/.exec(error.message)?.[0]}`,
      ),
    ).toEqual(["2 E0427", "3 E0427"]);
    expect(messagesOf(result)[0]).toContain(
      "'Keel.scarf' is declared from 'Keel.bolt', which is declared from 'Keel.scarf'",
    );
  });
});
