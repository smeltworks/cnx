import { describe, it, expect } from "vitest";
import EnumFieldClamp from "../EnumFieldClamp";
import type IPlannedBitmapClamp from "../../../../2-Plan/types/IPlannedBitmapClamp";

// ADR-034 (#2583): a value written to a whole bitmap, clamped field by field
describe("EnumFieldClamp", () => {
  const clamp: IPlannedBitmapClamp = {
    helper: "cnx_clamp_enum_field_u8",
    cType: "uint8_t",
    widthMask: null,
    computedType: "uint32_t",
    fields: [
      {
        mask: "0x3U",
        offset: "0U",
        runs: "cnx_enum_runs_Mode",
        length: "2U",
      },
      {
        mask: "0x3U",
        offset: "4U",
        runs: "cnx_enum_runs_Sparse",
        length: "4U",
      },
    ],
  };

  it("passes the value through one call per field, the value innermost", () => {
    expect(EnumFieldClamp.of(clamp, "raw")).toBe(
      "cnx_clamp_enum_field_u8(cnx_clamp_enum_field_u8(raw, 0x3U, 0U, cnx_enum_runs_Mode, 2U), 0x3U, 4U, cnx_enum_runs_Sparse, 4U)",
    );
  });

  it("converts a compound's computed result to the backing type first, per mode", () => {
    const one = { ...clamp, fields: clamp.fields.slice(0, 1) };
    expect(EnumFieldClamp.ofResult(one, "c + 1", { cppMode: false })).toBe(
      "cnx_clamp_enum_field_u8((uint8_t)(c + 1), 0x3U, 0U, cnx_enum_runs_Mode, 2U)",
    );
    expect(EnumFieldClamp.ofResult(one, "c + 1", { cppMode: true })).toBe(
      "cnx_clamp_enum_field_u8(static_cast<uint8_t>(c + 1), 0x3U, 0U, cnx_enum_runs_Mode, 2U)",
    );
  });
});
