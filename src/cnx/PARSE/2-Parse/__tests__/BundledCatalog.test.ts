/**
 * The build parses the target catalog and puts the answer into the CLI's
 * bundle. It must be what parsing the text gives, and it must count for that
 * text alone, so an edited catalog is still the one a run compiles for.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Installation from "../../1-Discover/Installation";
import NodeFileSystem from "../../1-Discover/NodeFileSystem";
import BundledCatalog from "../BundledCatalog";
import CnxSourceParser from "../CnxSourceParser";
import TargetCatalogParser from "../TargetCatalogParser";

const fs = NodeFileSystem.instance;
const SHIPPED = fs.readFile(Installation.catalog(fs));

/** A constant with no fields, and one that is reported since it is no literal */
const SMALL = `struct TargetDescription {
    string<32> name;
    u32 pointer_width;
    bool big_endian;
}
TargetDescription WIDE <- { name: "wide", pointer_width: 64, big_endian: false };
string<32> ALIAS <- "wide";
u32 COMPUTED <- 16 + 16;
`;

describe("the target catalog in the CLI's bundle", () => {
  const parse = vi.spyOn(CnxSourceParser, "parse");

  beforeEach(() => {
    parse.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Defines what the build defines for a bundle made from `text` */
  function bundle(text: string): void {
    const source = TargetCatalogParser.parse(text);
    vi.stubGlobal("BUNDLED_CATALOG", BundledCatalog.toJson(text, source));
    parse.mockClear();
  }

  it.each([
    ["the shipped catalog", SHIPPED],
    ["a catalog with an error in it", SMALL],
  ])("is what parsing gives, for %s", (_name, text) => {
    const parsed = TargetCatalogParser.parse(text);
    bundle(text);

    expect(TargetCatalogParser.parse(text)).toStrictEqual(parsed);
    expect(parse).not.toHaveBeenCalled();
  });

  it("counts for its own text alone", () => {
    bundle(SMALL);

    const edited = TargetCatalogParser.parse(SMALL.replace("64", "32"));

    expect(edited.entries[0].fields.get("pointer_width")).toBe(32);
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("is absent when cnx runs from its sources", () => {
    expect(BundledCatalog.sourceOf(SHIPPED)).toBeNull();
  });
});
