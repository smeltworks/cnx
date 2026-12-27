/**
 * The target catalog, parsed when the CLI's bundle was built.
 *
 * Each transpile needs the catalog, and parsing it took an eighth of a small
 * one's CPU time (128 of 1012 ms, measured 2026-12-24 on a busy laptop). So the
 * build parses it once (`scripts/CliBundle.ts`), and the bundle carries the
 * answer. The answer counts for the text it was read from and for no other: an
 * edited catalog is parsed, and so is each catalog when cnx runs from its
 * sources, where nothing is bundled.
 */
import JsonCodec from "../../utils/JsonCodec";
import type ITargetCatalogSource from "../../types/ITargetCatalogSource";

/** `toJson`'s answer, defined by the build and nowhere else */
declare const BUNDLED_CATALOG: string | undefined;

/** A catalog's text, and what `TargetCatalogParser` read from it */
interface IBundledCatalog {
  readonly text: string;
  readonly source: ITargetCatalogSource;
}

class BundledCatalog {
  /** What the build read from `text`, or null if it read no such text */
  static sourceOf(text: string): ITargetCatalogSource | null {
    if (typeof BUNDLED_CATALOG !== "string") {
      return null;
    }
    const bundled = JsonCodec.decode(
      JSON.parse(BUNDLED_CATALOG),
    ) as IBundledCatalog;
    return bundled.text === text ? bundled.source : null;
  }

  /** What the build defines `BUNDLED_CATALOG` as */
  static toJson(text: string, source: ITargetCatalogSource): string {
    const bundled: IBundledCatalog = { text, source };
    return JSON.stringify(JsonCodec.encode(bundled));
  }
}

export default BundledCatalog;
