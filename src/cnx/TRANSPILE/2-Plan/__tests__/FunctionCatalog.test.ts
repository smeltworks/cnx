/**
 * #2275 (ADR-029): 2.2 records which of a file's declarations names which
 * callback type, so the C that holds a declaration writes the typedefs it
 * names.
 */

import { describe, expect, it } from "vitest";
import FunctionCatalog from "../FunctionCatalog";

const namedBy = (catalog: FunctionCatalog, index: number): string[] => [
  ...(catalog.callbackTypeReferencesByDeclaration.get(index) ?? []),
];

describe("FunctionCatalog", () => {
  it("records each callback type under the declaration that names it", () => {
    const catalog = new FunctionCatalog();
    catalog.enterDeclaration(0);
    catalog.noteReference("Reel__tally");
    catalog.enterDeclaration(2);
    catalog.noteReference("Reel__tally");
    catalog.notePublicReference("Reel__count");

    expect(namedBy(catalog, 0)).toEqual(["Reel__tally"]);
    expect(namedBy(catalog, 2)).toEqual(["Reel__tally", "Reel__count"]);
    // Declaration 1 names none, and has no entry that says it names some
    expect(catalog.callbackTypeReferencesByDeclaration.has(1)).toBe(false);
  });

  it("keeps the file's whole answers beside the answer for each declaration", () => {
    const catalog = new FunctionCatalog();
    catalog.enterDeclaration(0);
    catalog.noteReference("Reel__tally");
    catalog.enterDeclaration(1);
    catalog.notePublicReference("Reel__count");

    expect([...catalog.callbackTypeReferences]).toEqual([
      "Reel__tally",
      "Reel__count",
    ]);
    expect([...catalog.publicCallbackTypeReferences]).toEqual(["Reel__count"]);
  });

  it("refuses a reference that no declaration of the file names", () => {
    const catalog = new FunctionCatalog();

    expect(() => catalog.noteReference("Reel__tally")).toThrow(
      "'Reel__tally' was noted before any",
    );
    expect(() => catalog.notePublicReference("Reel__count")).toThrow(
      "'Reel__count' was noted before any",
    );
  });
});
