/**
 * What 1.3 records as a possible callback use (#1825). Which uses are callbacks
 * is 1.4's, tested in `CallbackCompatibility.test`; this pins what the
 * artifact holds, which `TCallbackUse` documents as a place a file names what
 * may be a function: the name as written, never a function it was read as
 * (#1601).
 */
import { describe, expect, it } from "vitest";
import parse from "./testHelpers";
import CallbackUseCollector from "../collectors/CallbackUseCollector";
import ProgramLowering from "../../../2-Parse/ProgramLowering";
import type IWrittenName from "../../../../types/IWrittenName";

function usesIn(code: string) {
  return CallbackUseCollector.collect(
    ProgramLowering.program(parse(code), null),
    (scopeName) => scopeName,
  );
}

/** A recorded name as the source spells it */
function spelled(written: IWrittenName): string {
  const root = written.root === null ? "" : `${written.root}.`;
  const rest = written.ops.map((op) =>
    op.kind === "member" ? `.${op.name}` : `<${op.kind}>`,
  );
  return `${root}${written.name}${rest.join("")}`;
}

/** Each recorded value use's name as written, in source order. */
function namesIn(code: string): string[] {
  return usesIn(code).flatMap((use) =>
    use.kind === "type" ? [] : [spelled(use.written)],
  );
}

describe("CallbackUseCollector", () => {
  it("records an initializer that names what may be a function", () => {
    expect(
      namesIn(`
        void main() {
          PointCallback cb <- my_handler;
        }
      `),
    ).toEqual(["my_handler"]);
  });

  it("records an assignment and every declared type that may name a function (ADR-071)", () => {
    const uses = usesIn(`
        struct Timer {
          onTick handler;
        }
        void arm(onTick cb) {
          mut Timer t;
          t.handler <- my_tick;
        }
        scope S {
          void go() {
            tickSource s;
          }
        }
      `);
    expect(
      uses.map(
        (use) =>
          `${use.kind}:${use.kind === "type" ? use.functionName : spelled(use.written)}`,
      ),
    ).toEqual([
      "type:onTick",
      "type:onTick",
      "type:Timer",
      "assignment:my_tick",
      "type:tickSource",
      "type:S__tickSource",
    ]);
  });

  it("does not record a numeric literal, which cannot name a function", () => {
    // `\w` matches a digit, so a pattern starting with it read `5` as a name.
    // 1.4 never matched it to a function, but the artifact held it (#1869).
    expect(
      namesIn(`
        void main() {
          u8 x <- 5;
          u8 y <- 0x10;
          widget_set(5);
        }
      `),
    ).toEqual([]);
  });

  it("records each argument naming what may be a function, as it is written", () => {
    expect(
      namesIn(`
        scope Bus {
          public void tick() { }
          public void wire() {
            global.widget_set_flush_cb(0, this.tick);
            global.widget_set_flush_cb(1, Bus.tick);
          }
        }
      `),
    ).toEqual(["this.tick", "Bus.tick"]);
  });

  it("records a name through global. as written, with one name after it or two (#1601)", () => {
    // One name after `global.` was read as naming nothing, so the function
    // was never a callback.
    expect(
      namesIn(`
        scope Bus {
          public void tick() { }
        }
        void main() {
          PointCallback held <- global.onPoint;
          widget_set_flush_cb(0, global.onFlush);
          widget_set_flush_cb(1, global.Bus.tick);
        }
      `),
    ).toEqual(["global.onPoint", "global.onFlush", "global.Bus.tick"]);
  });

  it("records what a call calls as written, and where each name is", () => {
    const uses = usesIn(`
        scope Bus {
          public void wire() {
            global.widget_set_flush_cb(0, onFlush);
            this.send(onFlush);
          }
        }
      `);
    expect(
      uses.map((use) =>
        use.kind === "argument"
          ? `${spelled(use.callee)}(${use.argIndex}: ${spelled(use.written)}) at ${use.written.at.line}:${use.written.at.column}`
          : use.kind,
      ),
    ).toEqual([
      "global.widget_set_flush_cb(1: onFlush) at 4:42",
      "this.send(0: onFlush) at 5:22",
    ]);
  });

  it("does not record an argument that cannot name a function: a call or a subscript", () => {
    expect(
      namesIn(`
        void main() {
          widget_set(makeHandler());
          widget_set(handlers[0]);
          widget_set(config.handlers[0]);
        }
      `),
    ).toEqual([]);
  });

  it("records a use inside every statement that holds statements (#2003)", () => {
    expect(
      namesIn(`
        void main() {
          if (true) { widget_set(onIf); }
          while (false) { widget_set(onWhile); }
          for (u8 i <- 0; i < 1; i +<- 1) { widget_set(onFor); }
          do { widget_set(onDo); } while (false);
          critical { widget_set(onCritical); }
          { widget_set(onBlock); }
          forever { widget_set(onForever); }
        }
      `),
    ).toEqual([
      "onIf",
      "onWhile",
      "onFor",
      "onDo",
      "onCritical",
      "onBlock",
      "onForever",
    ]);
  });
});
