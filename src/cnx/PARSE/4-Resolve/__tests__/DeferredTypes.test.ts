/**
 * `DeferredTypes.settle` over Declare's real output, with the scope-type
 * predicate injected so each case says exactly which answer it hands in.
 *
 * Moved from 1.3's integration test (#2036): it exercises a 4-Resolve module,
 * and 1.3's tests now settle through `Program.settleFiles` like every other
 * caller outside 1.4.
 */
import ProgramLowering from "../../2-Parse/ProgramLowering";
import { beforeEach, describe, expect, it } from "vitest";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import DeferredTypes from "../DeferredTypes";
import SymbolGuards from "../../../types/symbols/SymbolGuards";
import TypeResolver from "../../../utils/TypeResolver";
import type IHeaderTypeReading from "../../../types/IHeaderTypeReading";

/** No headers: no type name is a header's (#2531) */
const NO_HEADER_TYPES = () => null;

let registry = new SymbolRegistry();

beforeEach(() => {
  registry = new SymbolRegistry();
});

describe("DeferredTypes.settle", () => {
  it("settles a deferred type against the whole-program set, and only that", () => {
    // The positive half. Deferring is only correct if something settles it,
    // so this runs 1.4's settlement over Declare's artifact -- and pairs it
    // with a negative control on the same symbols. Without the control, a
    // settlement that qualified unconditionally would pass the first
    // assertion and be wrong: `global.Point` inside `scope Spanned` must
    // stay `Point`, and that case is byte-identical here.
    const code = `scope Spanned { public Point origin() { return this.stored; } }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );

    const settled = DeferredTypes.settle(
      declared.symbols,
      (scopePath, name) =>
        scopePath === "Spanned" && name === "Point"
          ? "Spanned__Point"
          : undefined,
      () => false, // no headers: nothing is opaque (#1722)
      () => false,
      NO_HEADER_TYPES,
    );
    const origin = settled.find((sym) => sym.name === "origin");
    expect(origin && SymbolGuards.isFunction(origin)).toBe(true);
    if (origin && SymbolGuards.isFunction(origin)) {
      expect(TypeResolver.getTypeName(origin.returnType)).toBe(
        "Spanned__Point",
      );
    }

    const unqualified = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      () => false,
      NO_HEADER_TYPES,
    );
    const bare = unqualified.find((sym) => sym.name === "origin");
    if (bare && SymbolGuards.isFunction(bare)) {
      expect(TypeResolver.getTypeName(bare.returnType)).toBe("Point");
    }

    // And nothing deferred survives either settlement.
    expect(DeferredTypes.hasUnsettled(settled)).toBe(false);
    expect(DeferredTypes.hasUnsettled(unqualified)).toBe(false);
  });

  it("settles a bitmap field's enum type, and leaves an untyped field alone (#2583)", () => {
    const code = `scope Sensor { bitmap8 Flags { Mode MODE[2], Reserved[6] } }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );

    const settled = DeferredTypes.settle(
      declared.symbols,
      (scopePath, name) =>
        scopePath === "Sensor" && name === "Mode" ? "Sensor__Mode" : undefined,
      () => false,
      () => false,
      NO_HEADER_TYPES,
    );
    const flags = settled.find((sym) => sym.kind === "bitmap");
    expect(flags?.kind).toBe("bitmap");
    if (flags?.kind === "bitmap") {
      const mode = flags.fields.get("MODE");
      expect(mode?.type && TypeResolver.getTypeName(mode.type)).toBe(
        "Sensor__Mode",
      );
      expect(flags.fields.get("Reserved")?.type).toBeNull();
    }
    expect(DeferredTypes.hasUnsettled(settled)).toBe(false);

    // The negative control: a field type no scope declares settles to itself
    const unqualified = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      () => false,
      NO_HEADER_TYPES,
    );
    const bare = unqualified.find((sym) => sym.kind === "bitmap");
    if (bare?.kind === "bitmap") {
      const mode = bare.fields.get("MODE");
      expect(mode?.type && TypeResolver.getTypeName(mode.type)).toBe("Mode");
    }
  });

  it("stamps a parameter of a C function type, and only that parameter", () => {
    const code = `void keep(Handler handler, Gauge gauge) { }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );
    // `Handler` is a header's `typedef uint8_t Handler(int32_t);` and
    // `Gauge` one of its value types
    const reading = (noValue: "function" | null): IHeaderTypeReading => ({
      element: null,
      dimensions: [],
      volatile: false,
      spelling: null,
      named: null,
      bits: null,
      fieldCount: null,
      namesStruct: false,
      noValue,
      pointer: false,
      call: null,
      fields: null,
      membersListed: false,
      header: null,
      isUnion: false,
      declaration: null,
      each: null,
    });
    const settled = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      () => false,
      (name) => reading(name === "Handler" ? "function" : null),
    );
    const keep = settled.find((sym) => sym.name === "keep");
    expect(keep && SymbolGuards.isFunction(keep)).toBe(true);
    if (keep && SymbolGuards.isFunction(keep)) {
      expect(keep.parameters.map((p) => p.isCFunctionType)).toEqual([
        true,
        undefined,
      ]);
    }
  });

  it("stamps a struct field of an opaque type, and only that field (#1744)", () => {
    const code = `struct Motor { Dev d; u32 speed; }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );

    const settled = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      (typeName) => typeName === "Dev",
      () => false,
      NO_HEADER_TYPES,
    );
    const motor = settled.find((sym) => sym.name === "Motor");
    expect(motor?.kind).toBe("struct");
    if (motor?.kind === "struct") {
      expect(motor.fields.get("d")?.isOpaqueHandle).toBe(true);
      expect(motor.fields.get("speed")?.isOpaqueHandle).toBeUndefined();
    }

    // The negative control: with nothing opaque, nothing is stamped.
    const plain = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      () => false,
      NO_HEADER_TYPES,
    );
    const unstamped = plain.find((sym) => sym.name === "Motor");
    if (unstamped?.kind === "struct") {
      expect(unstamped.fields.get("d")?.isOpaqueHandle).toBeUndefined();
    }
  });
  it("types an E-prefixed function's name used as a type as a callback (#1984)", () => {
    const code = `u32 ETick() { return 1; }\nstruct Clock { ETick handler; }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );

    const settled = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      (cName) => cName === "ETick",
      NO_HEADER_TYPES,
    );
    const clock = settled.find((sym) => sym.name === "Clock");
    expect(clock?.kind).toBe("struct");
    if (clock?.kind === "struct") {
      expect(clock.fields.get("handler")?.type).toEqual({
        kind: "callback",
        name: "ETick",
      });
    }
  });

  it("types a function's name used as a type as a callback (#1984)", () => {
    const code = `u32 tick() { return 1; }\nstruct Clock { tick handler; tick[2] spares; }`;
    const declared = CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      "test.cnx",
      registry,
    );

    const settled = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      (cName) => cName === "tick",
      NO_HEADER_TYPES,
    );
    const clock = settled.find((sym) => sym.name === "Clock");
    expect(clock?.kind).toBe("struct");
    if (clock?.kind === "struct") {
      expect(clock.fields.get("handler")?.type).toEqual({
        kind: "callback",
        name: "tick",
      });
      expect(clock.fields.get("spares")?.type).toEqual({
        kind: "callback",
        name: "tick",
      });
    }

    // The negative control: a name that is not a function stays a struct.
    const plain = DeferredTypes.settle(
      declared.symbols,
      () => undefined,
      () => false,
      () => false,
      NO_HEADER_TYPES,
    );
    const unsettled = plain.find((sym) => sym.name === "Clock");
    if (unsettled?.kind === "struct") {
      expect(unsettled.fields.get("handler")?.type.kind).toBe("struct");
    }
  });
});
