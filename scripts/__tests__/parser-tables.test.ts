/**
 * A generated lexer or parser builds its tables when the first one is made.
 * ANTLR writes them as the value of a static field, which is built when the
 * module loads. The CLI loads all six modules, so each launch built six sets,
 * and a program that includes no header uses two.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import {
  CharStream,
  CommonTokenStream,
  ListTokenSource,
  type LexerATNSimulator,
  type ParserATNSimulator,
} from "antlr4ng";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** Each set of tables is built from its serialized form. Watched from before anything is loaded. */
const built = await vi.hoisted(async () => {
  const { ATNDeserializer } = await import("antlr4ng");
  return vi.spyOn(ATNDeserializer.prototype, "deserialize");
});

import Transpiler from "../../src/cli/Transpiler";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import ParserTables from "../parser-tables/ParserTables";
import TrackedFiles from "../utils/TrackedFiles";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";

const BUILT_BY_LOADING = built.mock.calls.length;

/** A generated class, made from what it reads */
type TRecognizerClass = new (input: CharStream | CommonTokenStream) => {
  readonly interpreter: LexerATNSimulator | ParserATNSimulator;
};

const rootDir = join(__dirname, "..", "..");

/** The file of each lexer and parser ANTLR generated */
const RECOGNIZERS = TrackedFiles.list(rootDir, ["src/*.ts"]).filter((path) =>
  /^export class \w+ extends antlr\.(?:Lexer|Parser) \{$/m.test(
    readFileSync(join(rootDir, path), "utf-8"),
  ),
);

describe("the tables of the generated lexers and parsers", () => {
  beforeEach(() => {
    built.mockClear();
  });

  it("are looked for in every file ANTLR generated one in", () => {
    expect(RECOGNIZERS.map((path) => basename(path, ".ts")).sort()).toEqual([
      "CLexer",
      "CPP14Lexer",
      "CPP14Parser",
      "CParser",
      "CnxLexer",
      "CnxParser",
    ]);
  });

  it("are not built by loading the transpiler", () => {
    expect(BUILT_BY_LOADING).toBe(0);
  });

  it("are cnx's own two for a program that includes no header", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cnx-parser-tables-"));
    try {
      const sourcePath = join(dir, "main.cnx");
      TranspilerEnvironment.enter();
      const result = await new Transpiler(
        { input: sourcePath, outDir: dir, noCache: true, target: "host" },
        NodeFileSystem.instance,
      ).transpile({ kind: "source", source: "u32 count <- 0;\n", sourcePath });

      expect(result.errors).toEqual([]);
      expect(built).toHaveBeenCalledTimes(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.each(RECOGNIZERS)(
    "are built by the first one made, and shared by the next: %s",
    async (path) => {
      const name = basename(path, ".ts");
      vi.resetModules();
      const module = (await import(/* @vite-ignore */ join(rootDir, path))) as {
        readonly [name: string]: TRecognizerClass;
      };
      const make = () =>
        new module[name](
          name.endsWith("Lexer")
            ? CharStream.fromString("")
            : new CommonTokenStream(new ListTokenSource([])),
        );
      expect(built).not.toHaveBeenCalled();

      const first = make();
      const second = make();

      expect(built).toHaveBeenCalledTimes(1);
      expect(second.interpreter.decisionToDFA).toBe(
        first.interpreter.decisionToDFA,
      );
    },
  );
});

describe("ParserTables.onFirstUse", () => {
  const FIELD =
    "    private static readonly decisionsToDFA = CLexer._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );";
  const file = (newline: string, ...fields: string[]) =>
    ["export class CLexer extends antlr.Lexer {", ...fields, "}"].join(newline);

  it.each(["\n", "\r\n"])(
    "makes the field a getter that builds the tables once, lines ending in %j",
    (newline) => {
      expect(ParserTables.onFirstUse(file(newline, FIELD), "CLexer.ts")).toBe(
        file(
          newline,
          "    // Written by scripts/parser-tables.ts. ANTLR builds these when the module loads.",
          "    private static __decisionsToDFA: antlr.DFA[];",
          "    private static get decisionsToDFA(): antlr.DFA[] {",
          "        if (!CLexer.__decisionsToDFA) {",
          "            CLexer.__decisionsToDFA = CLexer._ATN.decisionToState.map( (ds: antlr.DecisionState, index: number) => new antlr.DFA(ds, index) );",
          "        }",
          "",
          "        return CLexer.__decisionsToDFA;",
          "    }",
        ),
      );
    },
  );

  it.each([
    { what: "none", fields: [], found: 0 },
    {
      what: "one written another way",
      fields: [FIELD.replace("private static readonly", "private static")],
      found: 0,
    },
    { what: "two", fields: [FIELD, FIELD], found: 2 },
  ])("stops the generation at a file with $what", ({ fields, found }) => {
    expect(() =>
      ParserTables.onFirstUse(file("\n", ...fields), "CLexer.ts"),
    ).toThrow(`CLexer.ts: ${found} decisionsToDFA fields`);
  });

  it("stops at a file it has edited", () => {
    const edited = ParserTables.onFirstUse(file("\n", FIELD), "CLexer.ts");

    expect(() => ParserTables.onFirstUse(edited, "CLexer.ts")).toThrow(
      "CLexer.ts: 0 decisionsToDFA fields",
    );
  });
});
