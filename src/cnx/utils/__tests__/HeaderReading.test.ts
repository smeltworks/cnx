import { describe, it, expect, beforeEach } from "vitest";
import HeaderReading from "../HeaderReading";
import TTypeUtils from "../TTypeUtils";
import type IHeaderTypeReading from "../../types/IHeaderTypeReading";
import type IHeaderFieldReading from "../../types/IHeaderFieldReading";
import type TType from "../../types/TType";

/** A reading of `bits` bits, any other fact given */
const readingOf = (
  bits: number,
  facts: Partial<IHeaderTypeReading> = {},
): IHeaderTypeReading => ({
  element: null,
  dimensions: [],
  volatile: false,
  spelling: null,
  named: null,
  bits,
  fieldCount: null,
  namesStruct: false,
  noValue: null,
  pointer: false,
  call: null,
  fields: null,
  membersListed: false,
  header: null,
  isUnion: false,
  declaration: null,
  each: null,
  ...facts,
});

describe("HeaderReading (#2531)", () => {
  // The record 1.4 took where the value was declared, and the reading the
  // file reading the value gives the same name in its own headers
  const recorded = readingOf(32);
  const own = readingOf(8);
  const asked: Array<[string, boolean]> = [];
  const read = (name: string, knownForeign: boolean) => {
    asked.push([name, knownForeign]);
    return name === "Level" ? own : null;
  };

  beforeEach(() => {
    asked.length = 0;
  });

  describe("of", () => {
    it("gives a value's record, and asks the file's headers nothing", () => {
      expect(HeaderReading.of({ header: recorded }, "Level", read)).toBe(
        recorded,
      );
      expect(asked).toEqual([]);
    });

    it("reads a value with no record by its name in the file's headers", () => {
      expect(HeaderReading.of({}, "Level", read)).toBe(own);
      expect(HeaderReading.of(null, "Level", read, false)).toBe(own);
      expect(asked).toEqual([
        ["Level", true],
        ["Level", false],
      ]);
    });

    it("reads nothing for a value with no record and no name", () => {
      expect(HeaderReading.of(null, null, read)).toBeNull();
      expect(asked).toEqual([]);
    });
  });

  describe("ofType", () => {
    it.each<TType>([
      { kind: "struct", name: "Level", header: recorded },
      { kind: "enum", name: "Level", header: recorded },
      { kind: "external", name: "Level", header: recorded },
    ])("gives a $kind type's record", (type) => {
      expect(HeaderReading.ofType(type, read)).toBe(recorded);
      expect(asked).toEqual([]);
    });

    // A name written in a cnx declaration is a header's only if cnx declares
    // no such type; an external type is a header's whatever cnx declares
    it.each<[TType, boolean]>([
      [{ kind: "struct", name: "Level" }, false],
      [{ kind: "enum", name: "Level" }, false],
      [{ kind: "external", name: "Level" }, true],
    ])(
      "reads a %o with no record, asking cnx first unless external",
      (type, knownForeign) => {
        expect(HeaderReading.ofType(type, read)).toBe(own);
        expect(asked).toEqual([["Level", knownForeign]]);
      },
    );

    it.each<TType>([
      TTypeUtils.createPrimitive("u32"),
      TTypeUtils.createArray(
        { kind: "struct", name: "Level", header: recorded },
        [2],
      ),
    ])("reads no header type for a $kind", (type) => {
      expect(HeaderReading.ofType(type, read)).toBeNull();
      expect(asked).toEqual([]);
    });
  });

  describe("fieldIn", () => {
    const low: IHeaderFieldReading = {
      name: "low",
      info: { type: "uint8_t" },
      type: readingOf(8),
      call: null,
    };
    const pack = readingOf(16, { fields: [low], namesStruct: true });

    it("finds a field of the reading by name", () => {
      expect(HeaderReading.fieldIn(pack, "low")).toBe(low);
    });

    it.each<[string, IHeaderTypeReading | null, string]>([
      ["a field the struct lacks", pack, "high"],
      ["a reading of no struct", readingOf(8), "low"],
      ["no reading", null, "low"],
    ])("finds no field in %s", (_label, reading, member) => {
      expect(HeaderReading.fieldIn(reading, member)).toBeUndefined();
    });
  });

  describe("elementOf", () => {
    it("is an array typedef's element", () => {
      const each = readingOf(16);
      expect(
        HeaderReading.elementOf(
          readingOf(48, { dimensions: [3], named: "uint16_t", each }),
        ),
      ).toBe(each);
    });

    it("is the reading itself for any other type", () => {
      expect(HeaderReading.elementOf(recorded)).toBe(recorded);
    });
  });
});
