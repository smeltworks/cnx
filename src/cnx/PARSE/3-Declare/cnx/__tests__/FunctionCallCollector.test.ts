/**
 * What 1.3 records of the calls a file writes (ADR-030). Which function a
 * callee is, and whether a chain of calls leads back to its start, is 1.4's,
 * tested in `CallGraph.test`; this pins what the artifact holds: each callee
 * as written, by the declaration that writes it.
 */
import { describe, expect, it } from "vitest";
import parse from "./testHelpers";
import FunctionCallCollector from "../collectors/FunctionCallCollector";
import ProgramLowering from "../../../2-Parse/ProgramLowering";
import type IWrittenName from "../../../../types/IWrittenName";

/** A recorded name as the source spells it */
function spelled(written: IWrittenName): string {
  const root = written.root === null ? "" : `${written.root}.`;
  const rest = written.ops.map((op) =>
    op.kind === "member" ? `.${op.name}` : `<${op.kind}>`,
  );
  return `${root}${written.name}${rest.join("")}`;
}

/** Each declaration that writes a call, with its callees as written */
function callsIn(code: string): string[] {
  return FunctionCallCollector.collect(
    ProgramLowering.program(parse(code), null),
    (scopeName) => `path:${scopeName}`,
  ).map(
    (calls) =>
      `${calls.scopePath}|${calls.inFunction}|${calls.callees.map(spelled).join(",")}`,
  );
}

describe("FunctionCallCollector", () => {
  it("records each call of a function by the function that writes it, in source order", () => {
    expect(
      callsIn(`
        void first() {
          second();
          third(1);
        }
        void quiet() { }
        void last() {
          first();
        }
      `),
    ).toEqual(["|first|second,third", "|last|first"]);
  });

  it("records every spelling of a callee, as written", () => {
    expect(
      callsIn(`
        scope S {
          void go() {
            bare();
            this.own();
            S.named();
            global.file();
            global.Other.far();
          }
        }
      `),
    ).toEqual(["path:S|go|bare,this.own,S.named,global.file,global.Other.far"]);
  });

  it("gives a scope's function the path of its scope, and a file's the empty one", () => {
    expect(
      callsIn(`
        scope Inner {
          void member() { helper(); }
        }
        void file() { helper(); }
      `),
    ).toEqual(["path:Inner|member|helper", "|file|helper"]);
  });

  it("records a call nested in an argument, a condition and a loop", () => {
    expect(
      callsIn(`
        u32 go(u32 n) {
          u32 a <- outer(inner(n));
          bool ready <- check();
          if (ready = true) {
            while (a < n) {
              a <- step(a);
            }
          }
          return a;
        }
      `),
    ).toEqual(["|go|outer,inner,check,step"]);
  });

  it("records a declaration that is no function with no function name: its initializer is read where it stands", () => {
    expect(
      callsIn(`
        u32 seeded <- seed();
        scope S {
          u32 held <- this.make();
        }
      `),
    ).toEqual(["|null|seed", "path:S|null|this.make"]);
  });

  it("records the call a chain starts with, and none made through a value, which names no function", () => {
    expect(
      callsIn(`
        void go() {
          table[0](1);
          make().run();
        }
      `),
    ).toEqual(["|go|make"]);
  });

  it("holds where each call is written", () => {
    const calls = FunctionCallCollector.collect(
      ProgramLowering.program(
        parse("void go() {\n  one();\n    two();\n}"),
        null,
      ),
      (scopeName) => scopeName,
    );
    expect(calls[0].callees.map((callee) => callee.at)).toEqual([
      { line: 2, column: 2 },
      { line: 3, column: 4 },
    ]);
  });
});
