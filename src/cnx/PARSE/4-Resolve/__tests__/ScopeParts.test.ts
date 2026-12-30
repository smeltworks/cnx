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

  describe("filesShowing", () => {
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
    ]);

    describe.each(["struct", "enum", "bitmap"] as const)(
      "a %s, named after its definition",
      (kind) => {
        it("is shown to the home by no part", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "drum.cnx", kind),
          ).toEqual([]);
        });

        it("is shown to a later part by every part before it, in part order", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "cable.cnx", kind),
          ).toEqual(["drum.cnx", "brake.cnx"]);
        });

        it("is not shown by the parts after the file", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "brake.cnx", kind),
          ).toEqual(["drum.cnx"]);
        });
      },
    );

    describe.each(["variable", "register", "function"] as const)(
      "a %s, named from every part",
      (kind) => {
        it("is shown to the home by every later part", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "drum.cnx", kind),
          ).toEqual(["brake.cnx", "cable.cnx"]);
        });

        it("is shown to a middle part by the parts on both sides, in part order", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "brake.cnx", kind),
          ).toEqual(["drum.cnx", "cable.cnx"]);
        });

        it("is shown to the last part by every part before it", () => {
          expect(
            ScopeParts.filesShowing(parts, "Winch", "cable.cnx", kind),
          ).toEqual(["drum.cnx", "brake.cnx"]);
        });
      },
    );

    it.each(["struct", "variable"] as const)(
      "shows a %s to no file that declares no part of the scope",
      (kind) => {
        expect(
          ScopeParts.filesShowing(parts, "Winch", "other.cnx", kind),
        ).toEqual([]);
      },
    );

    it.each(["struct", "variable"] as const)(
      "shows a %s of a path that names no scope to no file",
      (kind) => {
        expect(
          ScopeParts.filesShowing(parts, "Crane", "drum.cnx", kind),
        ).toEqual([]);
      },
    );
  });

  // A function named as a type (ADR-029) is a type here, whatever part shows
  // it as a function to call
  describe("filesShowingTypes", () => {
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
    ]);

    it("shows the home the types of no part", () => {
      expect(ScopeParts.filesShowingTypes(parts, "Winch", "drum.cnx")).toEqual(
        [],
      );
    });

    it("shows a middle part the types of the parts before it alone", () => {
      expect(ScopeParts.filesShowingTypes(parts, "Winch", "brake.cnx")).toEqual(
        ["drum.cnx"],
      );
    });

    it("shows the last part the types of every part before it, in part order", () => {
      expect(ScopeParts.filesShowingTypes(parts, "Winch", "cable.cnx")).toEqual(
        ["drum.cnx", "brake.cnx"],
      );
    });

    it("shows no types to a file that declares no part of the scope", () => {
      expect(ScopeParts.filesShowingTypes(parts, "Winch", "other.cnx")).toEqual(
        [],
      );
    });

    it("shows no types of a path that names no scope", () => {
      expect(ScopeParts.filesShowingTypes(parts, "Crane", "drum.cnx")).toEqual(
        [],
      );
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

  describe("isLaterPart", () => {
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
    ]);

    it.each([
      ["drum.cnx", "brake.cnx", true],
      ["drum.cnx", "cable.cnx", true],
      ["brake.cnx", "cable.cnx", true],
      ["brake.cnx", "drum.cnx", false],
      ["cable.cnx", "drum.cnx", false],
      ["brake.cnx", "brake.cnx", false],
      ["other.cnx", "cable.cnx", false],
      ["drum.cnx", "other.cnx", false],
    ])("from %s, %s is a later part: %s", (sourceFile, otherFile, later) => {
      expect(
        ScopeParts.isLaterPart(parts, "Winch", sourceFile, otherFile),
      ).toBe(later);
    });

    it("is false for a path that names no scope", () => {
      expect(
        ScopeParts.isLaterPart(parts, "Crane", "drum.cnx", "brake.cnx"),
      ).toBe(false);
    });
  });

  describe("laterFilesByFile", () => {
    const reachOrder = ["mast.cnx", "drum.cnx", "brake.cnx", "cable.cnx"];
    const parts = new Map([
      [
        "Winch",
        { home: "drum.cnx", files: ["drum.cnx", "brake.cnx", "cable.cnx"] },
      ],
      ["Crane", { home: "mast.cnx", files: ["mast.cnx", "cable.cnx"] }],
      ["Hook", { home: "brake.cnx", files: ["brake.cnx"] }],
    ]);

    it("lists the later parts of a scope the file is the home of", () => {
      const later = ScopeParts.laterFilesByFile(parts, reachOrder);

      expect(later.get("drum.cnx")).toEqual(["brake.cnx", "cable.cnx"]);
      expect(later.get("mast.cnx")).toEqual(["cable.cnx"]);
    });

    it("leaves out the parts before the file, which its header names already", () => {
      const later = ScopeParts.laterFilesByFile(parts, reachOrder);

      expect(later.get("brake.cnx")).toEqual(["cable.cnx"]);
    });

    it("has no entry for a file that declares only last parts", () => {
      const later = ScopeParts.laterFilesByFile(parts, reachOrder);

      expect(later.has("cable.cnx")).toBe(false);
    });

    it("lists the later parts in the order the run reaches them", () => {
      const later = ScopeParts.laterFilesByFile(parts, [
        "mast.cnx",
        "drum.cnx",
        "cable.cnx",
        "brake.cnx",
      ]);

      expect(later.get("drum.cnx")).toEqual(["cable.cnx", "brake.cnx"]);
    });
  });
});
