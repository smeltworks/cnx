/**
 * A table a program's names are looked up in answers for its own names alone
 * (#1609): a type named `toString` was read as the method every object has.
 */
import { describe, it, expect } from "vitest";
import NameTable from "../NameTable";
import typeUtils from "../mapType";
import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import C_TYPE_WIDTH from "../../TRANSPILE/2-Plan/types/C_TYPE_WIDTH";
import WIDER_TYPE_MAP from "../../TRANSPILE/2-Plan/types/WIDER_TYPE_MAP";

const INHERITED = ["toString", "constructor", "valueOf", "hasOwnProperty"];

describe("NameTable", () => {
  it.each([
    ["one built here", NameTable.of({ u8: 1 }), "u8"],
    ["the C types", typeUtils.TYPE_MAP, "u8"],
    ["the cnx widths", TYPE_WIDTH, "u8"],
    ["the C widths", C_TYPE_WIDTH, "uint8_t"],
    ["the wider types", WIDER_TYPE_MAP, "u8"],
  ])("answers only for the names of %s", (_what, table, own) => {
    expect(table[own]).toBeDefined();
    expect(own in table).toBe(true);
    for (const name of INHERITED) {
      expect(table[name]).toBeUndefined();
      expect(name in table).toBe(false);
    }
  });

  it("keeps a type of such a name as it is written", () => {
    expect(typeUtils.mapType("toString")).toBe("toString");
    expect(typeUtils.isBuiltInType("constructor")).toBe(false);
    expect(typeUtils.isBuiltInType("u32")).toBe(true);
  });
});
