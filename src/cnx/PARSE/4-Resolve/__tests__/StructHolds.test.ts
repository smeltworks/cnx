/**
 * ADR-030 (#2275): which struct holds which, the order C defines them in,
 * and the structs that hold themselves.
 *
 * Each case runs the real 1.3 resolver and builds the real program, so the
 * fields are the settled ones `StructHolds` is given in production.
 */
import { beforeEach, describe, expect, it } from "vitest";
import ProgramLowering from "../../2-Parse/ProgramLowering";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import Program from "../Program";
import StructHolds from "../StructHolds";
import type IStructHolds from "../types/IStructHolds";
import type TSymbol from "../../../types/symbols/TSymbol";

let registry = new SymbolRegistry();

beforeEach(() => {
  registry = new SymbolRegistry();
});

/**
 * The holds of `sources`, by file name, in the order the run reaches them.
 * No file includes another, so two files meet only as parts of one scope.
 *
 * @param reached the reach order, when it is not the order of `sources`
 */
function holdsOf(
  sources: Record<string, string>,
  reached?: readonly string[],
): IStructHolds {
  const names = Object.keys(sources);
  const reachOrder = reached ?? names;
  const files = names.map((name) =>
    CnxResolver.resolve(
      ProgramLowering.program(parse(sources[name]), null),
      name,
      registry,
    ),
  );
  const program = Program.build(files, {
    cppMode: false,
    visibility: { reachOrder, cnxIncludesByFile: new Map() },
  });
  const symbolsByFile = new Map<string, ReadonlyArray<TSymbol>>(
    names.map((name) => [name, program.symbolsInFile(name)]),
  );
  return StructHolds.derive(symbolsByFile, reachOrder);
}

/** The C names of the structs, in the order C defines them */
function ordered(holds: IStructHolds): string[] {
  return [...holds.rankByCName]
    .sort((a, b) => a[1] - b[1])
    .map((entry) => entry[0]);
}

describe("StructHolds", () => {
  describe("the order C defines the structs in", () => {
    it("is the order of the file where no struct holds one below it", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "struct Sail { u32 area; }",
          "struct Yard { Sail sail; }",
          "struct Mast { Yard yard; Sail spare; }",
          "struct Deck { u32 planks; }",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual(["Sail", "Yard", "Mast", "Deck"]);
    });

    it("puts a struct of a scope after the structs it holds, declared below it", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "scope Rig {",
          "  public struct Mast { Yard yard; }",
          "  public struct Deck { u32 planks; }",
          "  public struct Yard { Sail sail; }",
          "  public struct Sail { u32 area; }",
          "}",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual([
        "Rig__Sail",
        "Rig__Yard",
        "Rig__Mast",
        "Rig__Deck",
      ]);
    });

    it("follows the elements of an array field", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "scope Rig {",
          "  public struct Mast { Yard[2] yards; }",
          "  public struct Yard { u32 length; }",
          "}",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual(["Rig__Yard", "Rig__Mast"]);
    });

    it("ranks a struct once, however many structs hold it", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "scope Rig {",
          "  public struct Mast { Yard yard; Boom boom; }",
          "  public struct Yard { Sail sail; }",
          "  public struct Boom { Sail sail; }",
          "  public struct Sail { u32 area; }",
          "}",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual([
        "Rig__Sail",
        "Rig__Yard",
        "Rig__Boom",
        "Rig__Mast",
      ]);
    });

    it("takes the files in the order the run reaches them, and a file it does not reach after them", () => {
      const sources = {
        "late.cnx": "struct Late { u32 n; }",
        "home.cnx": "struct Home { u32 n; }",
        "alone.cnx": "struct Alone { u32 n; }",
      };

      expect(ordered(holdsOf(sources, ["home.cnx", "late.cnx"]))).toEqual([
        "Home",
        "Late",
        "Alone",
      ]);
    });

    it("ranks no enum and no bitmap: they hold nothing", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "enum Trim { LOOSE, TAUT }",
          "bitmap8 Lacing { Tight, Rest[7] }",
          "struct Sail { Trim trim; Lacing lacing; }",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual(["Sail"]);
    });

    it("still ranks the structs that hold themselves, where they are met", () => {
      const holds = holdsOf({
        "rig.cnx": [
          "scope Rig {",
          "  public struct Loop { Knot knot; }",
          "  public struct Knot { Loop loop; }",
          "  public struct Sail { u32 area; }",
          "}",
        ].join("\n"),
      });

      expect(ordered(holds)).toEqual(["Rig__Knot", "Rig__Loop", "Rig__Sail"]);
    });
  });

  describe("the chain from one struct to another", () => {
    const holds = () =>
      holdsOf({
        "rig.cnx": [
          "scope Rig {",
          "  public struct Loop { Knot knot; }",
          "  public struct Knot { Bight[2] bights; }",
          "  public struct Bight { Loop loop; }",
          "  public struct Bead { Bead next; }",
          "  public struct Beside { Loop loop; }",
          "  public struct Sail { u32 area; }",
          "}",
        ].join("\n"),
      });

    it("names the structs on the way, as their authors do", () => {
      expect(holds().chainTo("Rig__Knot", "Rig__Loop")).toEqual([
        "Rig.Knot",
        "Rig.Bight",
        "Rig.Loop",
      ]);
    });

    it("is the struct alone for one named in its own field", () => {
      expect(holds().chainTo("Rig__Bead", "Rig__Bead")).toEqual(["Rig.Bead"]);
    });

    it("is null from a struct that does not hold the other", () => {
      // `Beside` holds `Loop`, and nothing holds `Beside`
      expect(holds().chainTo("Rig__Loop", "Rig__Beside")).toBeNull();
      expect(holds().chainTo("Rig__Sail", "Rig__Loop")).toBeNull();
    });

    it("is null from a name that is no struct of the run", () => {
      expect(holds().chainTo("Rig__Absent", "Rig__Loop")).toBeNull();
    });
  });
});
