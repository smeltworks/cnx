import { describe, expect, it } from "vitest";
import ReadCauses from "../ReadCauses";
import AdrProvenance from "../../../../instrumentation/AdrProvenance";
import type ITranspileError from "../../../../types/ITranspileError";

const e0381 = (
  line: number,
  column: number,
  read: string,
  use: string,
  helpText?: string,
  adr: "015" | "044" = "015",
): ITranspileError => ({
  line,
  column,
  message: "E0381",
  severity: "error",
  helpText,
  cause: { read, use, adr },
});

describe("ReadCauses.onePerCause (ADR-015: one report per cause)", () => {
  it("keeps the first site in a file and names the others in its help", () => {
    const merged = ReadCauses.onePerCause(
      new Map([
        [
          "/p/main.cnx",
          [
            e0381(11, 2, "lib|6:16|count", "the call to 'h.run'"),
            e0381(10, 19, "lib|6:16|count", "the handover of 'ping'", "why"),
          ],
        ],
      ]),
    );
    expect(merged.get("/p/main.cnx")!.map((e) => [e.line, e.helpText])).toEqual(
      [
        [
          10,
          "why; the same read is also reached by the call to 'h.run' at 11:2",
        ],
      ],
    );
  });

  it("keeps the first file's site and names another file's site with its file", () => {
    const merged = ReadCauses.onePerCause(
      new Map([
        [
          "/p/other.cnx",
          [e0381(5, 23, "lib|6:16|count", "the handover of 'ping'")],
        ],
        [
          "/p/main.cnx",
          [e0381(5, 23, "lib|6:16|count", "the handover of 'ping'")],
        ],
      ]),
    );
    expect(merged.get("/p/main.cnx")).toEqual([]);
    expect(merged.get("/p/other.cnx")!.map((e) => e.helpText)).toEqual([
      "the same read is also reached by the handover of 'ping' at main.cnx:5:23",
    ]);
  });

  it("leaves a different read, and an error with no cause, alone", () => {
    const other: ITranspileError = {
      line: 1,
      column: 0,
      message: "E0001",
      severity: "error",
    };
    const merged = ReadCauses.onePerCause(
      new Map([
        [
          "/p/main.cnx",
          [
            other,
            e0381(3, 2, "lib|6:16|count", "the read"),
            e0381(4, 2, "lib|7:16|count", "the read"),
          ],
        ],
      ]),
    );
    expect(merged.get("/p/main.cnx")!.map((e) => [e.line, e.helpText])).toEqual(
      [
        [1, undefined],
        [3, undefined],
        [4, undefined],
      ],
    );
  });

  it("records ADR-044's provenance only for a bounded report it keeps", () => {
    AdrProvenance.reset();
    ReadCauses.onePerCause(
      new Map([
        [
          "/p/main.cnx",
          [
            e0381(3, 2, "lib|6:16|count", "the read", undefined, "044"),
            e0381(9, 2, "lib|6:16|count", "the call to 'f'", undefined, "044"),
            e0381(12, 2, "lib|7:16|other", "the read"),
          ],
        ],
      ]),
    );
    expect(
      AdrProvenance.collect().map((site) => [site.adr, site.line, site.column]),
    ).toEqual([["044", 3, 2]]);
    AdrProvenance.reset();
  });
});
