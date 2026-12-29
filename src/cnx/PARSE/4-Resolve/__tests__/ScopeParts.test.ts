import { beforeEach, describe, expect, it } from "vitest";
import ProgramLowering from "../../2-Parse/ProgramLowering";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import type IFileSymbols from "../../../types/IFileSymbols";
import ScopeParts from "../ScopeParts";

describe("ScopeParts", () => {
  let registry: SymbolRegistry;

  beforeEach(() => {
    registry = new SymbolRegistry();
  });

  const declare = (code: string, sourceFile: string): IFileSymbols =>
    CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      sourceFile,
      registry,
    );

  const winch = (member: string): string =>
    `scope Winch { public u8 ${member}() { return 1; } }`;

  describe("derive", () => {
    it("makes the first file the run reaches the scope's home", () => {
      const files = [
        declare(winch("brake"), "brake.cnx"),
        declare(winch("drum"), "drum.cnx"),
      ];

      const parts = ScopeParts.derive(files, ["drum.cnx", "brake.cnx"]);

      expect(parts.get("Winch")).toEqual({
        home: "drum.cnx",
        files: ["drum.cnx", "brake.cnx"],
      });
    });

    it("follows the reach order, not the order the files are declared in", () => {
      const files = [
        declare(winch("drum"), "drum.cnx"),
        declare(winch("brake"), "brake.cnx"),
      ];

      const parts = ScopeParts.derive(files, ["brake.cnx", "drum.cnx"]);

      expect(parts.get("Winch")?.home).toBe("brake.cnx");
    });

    it("puts a file the reach order does not list after the listed ones", () => {
      const files = [
        declare(winch("spare"), "spare.cnx"),
        declare(winch("drum"), "drum.cnx"),
      ];

      const parts = ScopeParts.derive(files, ["drum.cnx"]);

      expect(parts.get("Winch")?.files).toEqual(["drum.cnx", "spare.cnx"]);
    });

    it("lists a scope one file declares, with that file as its only part", () => {
      const files = [declare(winch("drum"), "drum.cnx")];

      const parts = ScopeParts.derive(files, ["drum.cnx"]);

      expect(parts.get("Winch")).toEqual({
        home: "drum.cnx",
        files: ["drum.cnx"],
      });
    });

    it("lists a file once however many blocks of the scope it declares", () => {
      const files = [
        declare(`${winch("drum")}\n${winch("spool")}`, "drum.cnx"),
        declare(winch("brake"), "brake.cnx"),
      ];

      const parts = ScopeParts.derive(files, ["drum.cnx", "brake.cnx"]);

      expect(parts.get("Winch")?.files).toEqual(["drum.cnx", "brake.cnx"]);
    });

    it("has no entry for a name no file declares as a scope", () => {
      const files = [declare(`u8 Winch <- 1;`, "drum.cnx")];

      expect(ScopeParts.derive(files, ["drum.cnx"]).has("Winch")).toBe(false);
    });
  });

  describe("earlierFiles", () => {
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
    ]);

    it("is empty for the home", () => {
      expect(ScopeParts.earlierFiles(parts, "Winch", "drum.cnx")).toEqual([]);
    });

    it("is every part before a later part, in part order", () => {
      expect(ScopeParts.earlierFiles(parts, "Winch", "cable.cnx")).toEqual([
        "drum.cnx",
        "brake.cnx",
      ]);
    });

    it("leaves out the parts after the file", () => {
      expect(ScopeParts.earlierFiles(parts, "Winch", "brake.cnx")).toEqual([
        "drum.cnx",
      ]);
    });

    it("is empty for a file that declares no part of the scope", () => {
      expect(ScopeParts.earlierFiles(parts, "Winch", "other.cnx")).toEqual([]);
    });

    it("is empty for a path that names no scope", () => {
      expect(ScopeParts.earlierFiles(parts, "Crane", "drum.cnx")).toEqual([]);
    });
  });

  describe("earlierFilesByFile", () => {
    const reachOrder = ["mast.cnx", "drum.cnx", "brake.cnx", "cable.cnx"];
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
      ["Crane", { home: "mast.cnx", files: ["mast.cnx", "cable.cnx"] }],
      ["Hook", { home: "brake.cnx", files: ["brake.cnx"] }],
    ]);

    it("has no entry for a file that declares only homes", () => {
      const earlier = ScopeParts.earlierFilesByFile(parts, reachOrder);

      expect(earlier.has("drum.cnx")).toBe(false);
      expect(earlier.has("mast.cnx")).toBe(false);
    });

    it("lists the earlier parts of a scope the file declares a later part of", () => {
      const earlier = ScopeParts.earlierFilesByFile(parts, reachOrder);

      expect(earlier.get("brake.cnx")).toEqual(["drum.cnx"]);
    });

    it("lists the earlier parts of every scope of the file once, in the order the run reaches them", () => {
      const earlier = ScopeParts.earlierFilesByFile(parts, reachOrder);

      // `Winch` is listed first and gives drum and brake; `Crane` gives mast,
      // which the run reaches before both
      expect(earlier.get("cable.cnx")).toEqual([
        "mast.cnx",
        "drum.cnx",
        "brake.cnx",
      ]);
    });

    it("puts a file the reach order does not list after the listed ones", () => {
      const earlier = ScopeParts.earlierFilesByFile(parts, ["drum.cnx"]);

      expect(earlier.get("cable.cnx")?.[0]).toBe("drum.cnx");
    });

    it("has no entry for a file that declares no scope", () => {
      expect(
        ScopeParts.earlierFilesByFile(parts, reachOrder).has("other.cnx"),
      ).toBe(false);
    });
  });
});
