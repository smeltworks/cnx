/**
 * What 1.3 records of a scope variable's declaration (ADR-030, #2275): the
 * names its initializer and its array sizes write. Which declaration a name
 * is, and whether a chain of them leads back, is 1.4's (`VariableNeeds`).
 */
import { describe, expect, it } from "vitest";
import parse from "./testHelpers";
import VariableReadCollector from "../collectors/VariableReadCollector";
import ProgramLowering from "../../../2-Parse/ProgramLowering";
import type IWrittenName from "../../../../types/IWrittenName";

function readsIn(code: string) {
  return VariableReadCollector.collect(
    ProgramLowering.program(parse(code), null),
    (scopeName) => `path of ${scopeName}`,
  );
}

/** A recorded name as the source spells its start */
function spelled(written: IWrittenName): string {
  const root = written.root === null ? "" : `${written.root}.`;
  return `${root}${written.name}`;
}

/** Each variable with the names its declaration writes, in source order */
function namesIn(code: string): string[] {
  return readsIn(code).map(
    (reads) => `${reads.variable}: ${reads.names.map(spelled).join(" ")}`,
  );
}

describe("VariableReadCollector", () => {
  it("records the names of an initializer, as written", () => {
    expect(
      namesIn(`
        scope S {
          public u32 total <- part + this.count + global.base;
          public u32 part <- 2;
          public u32 count <- 3;
        }
      `),
    ).toEqual(["total: part this.count global.base"]);
  });

  it("records the names of an array's sizes and of its elements", () => {
    expect(
      namesIn(`
        scope S {
          public mut u8[rows][columns] grid;
          public u32[2] pair <- [low, high];
        }
      `),
    ).toEqual(["grid: rows columns", "pair: low high"]);
  });

  it("records the start of a name that goes on, and the names of a struct's fields' values", () => {
    expect(
      namesIn(`
        scope S {
          public u32 width <- buffer.type_element_count;
          public Batten batten <- { luff: spare, count: n };
        }
      `),
    ).toEqual(["width: buffer", "batten: spare n"]);
  });

  it("records the names of a constructor's arguments", () => {
    expect(
      namesIn(`
        scope S {
          public Widget widget(size, depth);
          public u32 size <- 4;
          public u32 depth <- 2;
        }
      `),
    ).toEqual(["widget: size depth"]);
  });

  it("records where each name is written, and the path of the scope", () => {
    const reads = readsIn(
      ["scope S {", "  public u32 M <- N;", "}"].join("\n"),
    );

    expect(reads).toHaveLength(1);
    expect(reads[0].scopePath).toBe("path of S");
    expect(reads[0].names[0].at).toMatchObject({ line: 2, column: 18 });
  });

  it("records nothing for a variable declared from no name, a function's local or a file's variable", () => {
    // NEGATIVE CONTROL: only a scope's own variables are ordered by 1.4
    expect(
      namesIn(`
        u32 base <- 1;
        u32 above <- base;
        scope S {
          public u32 plain <- 4;
          public mut u32 unset;
          public u32 read() {
            u32 local <- plain;
            return local;
          }
        }
      `),
    ).toEqual([]);
  });
});
