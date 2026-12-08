/**
 * Issue #1219: reads every ADR's declared matrix from a decisions directory.
 *
 * Separate from the CLI so the drop/keep decision is testable. That decision is
 * load-bearing: an ADR silently dropped here takes every obligation it declared
 * with it, and the gate still reports "satisfied".
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import AdrMatrixDeclaration from "./AdrMatrixDeclaration";
import MatrixCell from "./MatrixCell";
import MatrixRule from "./MatrixRule";
import IMatrixDeclaration from "../types/IMatrixDeclaration";

const ADR_FILENAME = /^adr-(\d{3})-.*\.md$/;

/**
 * Parse the matrix declaration out of every `adr-NNN-*.md` in `decisionsDir`,
 * keyed by MatrixRule id: the ADR's own table, and one per rule or code table.
 * `owners` maps an ADR number to the codes docs/error-codes.md's ADR column
 * gives it (ErrorCodeRegistry.owners), and `retired` holds the codes the
 * registry retires. Both are required: a default that skipped them would let
 * a code table gate a code no ADR states, which is #2655.
 *
 * An ADR with no `MATRIX-SEVERITY` marker takes no part and is omitted. An ADR
 * that HAS the marker is always included, even when nothing could be read from
 * it -- "declares a matrix I could not parse" and "declares no matrix" are
 * different facts, and only the first is a fault. Collapsing them is how a
 * malformed table removes every obligation without a word.
 */
/**
 * #1620 review: a code table declares every cell. A cell left out
 * reads as `off` with no note, which is how a context added later (`for
 * header`, #1646) went unexamined in 67 tables.
 */
function undeclaredCells(table: IMatrixDeclaration): string[] {
  return MatrixCell.all()
    .filter(
      ({ context, relationship }) =>
        !table.severities.has(MatrixCell.key(context, relationship)),
    )
    .map(
      ({ context, relationship }) =>
        `ADR-${table.adr}: leaves "${context} / ${relationship}" undeclared`,
    );
}

/** The one walk: each `adr-NNN-*.md` in `decisionsDir`, in name order */
function adrEntries(decisionsDir: string): { adr: string; entry: string }[] {
  if (!existsSync(decisionsDir)) return [];
  return readdirSync(decisionsDir)
    .sort()
    .flatMap((entry) => {
      const match = ADR_FILENAME.exec(entry);
      return match === null ? [] : [{ adr: match[1], entry }];
    });
}

function adrFiles(decisionsDir: string): { adr: string; markdown: string }[] {
  return adrEntries(decisionsDir).map(({ adr, entry }) => ({
    adr,
    markdown: readFileSync(join(decisionsDir, entry), "utf-8"),
  }));
}

/** #2655: the number of every `adr-NNN-*.md` in `decisionsDir` (`034`) */
function numbers(decisionsDir: string): Set<string> {
  return new Set(adrEntries(decisionsDir).map(({ adr }) => adr));
}

/** #2655: the ADRs docs/error-codes.md gives each code, by code */
function adrsByCode(
  owners: ReadonlyMap<string, readonly string[]>,
): Map<string, string[]> {
  const byCode = new Map<string, string[]>();
  for (const [adr, codes] of owners) {
    for (const code of codes) {
      byCode.set(code, [...(byCode.get(code) ?? []), adr]);
    }
  }
  return byCode;
}

/** Why an ADR may not hold a table for `code`: which ADRs the registry gives it */
function givenElsewhere(
  code: string,
  byCode: ReadonlyMap<string, readonly string[]>,
): string {
  const adrs = byCode.get(code);
  return adrs === undefined
    ? "which docs/error-codes.md gives to no ADR"
    : `which docs/error-codes.md gives to ${[...adrs]
        .sort((a, b) => a.localeCompare(b))
        .map((adr) => `ADR-${adr}`)
        .join(", ")}`;
}

/** The one message for a table whose code gates nothing */
function undeclaredTable(
  adr: string,
  table: string,
  code: string,
  cause: string,
): string {
  return `ADR-${adr}: has ${table} for ${code}, ${cause}`;
}

/**
 * Why a code table gates nothing, or `null` when it is sound. A retired code
 * is stated by nothing; any other code must be one docs/error-codes.md gives
 * to this ADR.
 */
function codeTableFault(
  code: string,
  context: {
    declared: readonly string[];
    retired: ReadonlySet<string>;
    byCode: ReadonlyMap<string, readonly string[]>;
  },
): string | null {
  if (context.retired.has(code)) return "which docs/error-codes.md retires";
  return context.declared.includes(code)
    ? null
    : givenElsewhere(code, context.byCode);
}

function read(
  decisionsDir: string,
  owners: ReadonlyMap<string, readonly string[]>,
  retired: ReadonlySet<string>,
): Map<string, IMatrixDeclaration> {
  const declarations = new Map<string, IMatrixDeclaration>();
  const byCode = adrsByCode(owners);

  for (const { adr, markdown } of adrFiles(decisionsDir)) {
    const tables = AdrMatrixDeclaration.tablesIn(markdown);
    for (const table of tables) {
      const ruleId = MatrixRule.id(adr, table.name);
      if (table.kind === "code" && !DiagnosticManifest.isCode(table.name)) {
        declarations.set(ruleId, {
          adr: ruleId,
          severities: new Map(),
          errors: [
            `ADR-${adr}: \`code: ${table.name}\` is not a diagnostic code`,
          ],
        });
        continue;
      }
      const parsed = AdrMatrixDeclaration.parse(markdown, ruleId, table);
      const ruleTable =
        table.kind === "code" && parsed.severities.size > 0
          ? {
              ...parsed,
              errors: [...parsed.errors, ...undeclaredCells(parsed)],
            }
          : parsed;
      declarations.set(
        ruleId,
        ruleTable.severities.size > 0 || ruleTable.errors.length > 0
          ? ruleTable
          : {
              ...ruleTable,
              errors: [
                `ADR-${ruleId}: MATRIX-SEVERITY marker present but no cell could be read`,
              ],
            },
      );
    }

    // #1620, #2655: every code docs/error-codes.md gives this ADR needs its
    // own table, and every code table must be for a code it gives this ADR.
    // A code given to several ADRs needs a table in each, since a fixture
    // fills only the tables of the ADRs its tag names. Without the first
    // rule, a code with no table would be gated by nothing; without the
    // second, a table would hold this ADR's fixtures to a rule its text does
    // not state. A retired code is stated by nothing: nothing emits it, so a
    // table would be dead, and the column gives it no ADR
    // (ErrorCodeRegistry.check holds a retired cell to `—`).
    if (markdown.includes(AdrMatrixDeclaration.ANY_MARKER)) {
      const declared = owners.get(adr) ?? [];
      const codeTables = tables
        .filter((t) => t.kind === "code" && DiagnosticManifest.isCode(t.name))
        .map((t) => t.name);
      for (const code of declared) {
        if (codeTables.includes(code)) continue;
        const codeId = MatrixRule.id(adr, code);
        declarations.set(codeId, {
          adr: codeId,
          severities: new Map(),
          errors: [
            `ADR-${adr}: docs/error-codes.md gives it ${code}, but it has no <!-- MATRIX-SEVERITY code: ${code} --> table`,
          ],
        });
      }
      for (const code of codeTables) {
        const cause = codeTableFault(code, { declared, retired, byCode });
        if (cause === null) continue;
        const codeId = MatrixRule.id(adr, code);
        const existing = declarations.get(codeId)!;
        declarations.set(codeId, {
          ...existing,
          errors: [
            ...existing.errors,
            undeclaredTable(adr, "a table", code, cause),
          ],
        });
      }
    }

    const declaration = AdrMatrixDeclaration.parse(markdown, adr);

    if (declaration.severities.size > 0 || declaration.errors.length > 0) {
      declarations.set(adr, declaration);
      continue;
    }

    if (!markdown.includes(AdrMatrixDeclaration.SEVERITY_MARKER)) continue;

    declarations.set(adr, {
      ...declaration,
      errors: [
        `ADR-${adr}: MATRIX-SEVERITY marker present but no cell could be read`,
      ],
    });
  }

  return declarations;
}

/**
 * #1618: every ADR's position tables, keyed by MatrixRule id ("024 E0869").
 * A table for a code docs/error-codes.md does not give its ADR (`owners`, as
 * `read` takes it) would gate a code another ADR states, so it is an error
 * like a code table's.
 */
function readPositions(
  decisionsDir: string,
  owners: ReadonlyMap<string, readonly string[]>,
): Map<string, IMatrixDeclaration> {
  const declarations = new Map<string, IMatrixDeclaration>();
  const byCode = adrsByCode(owners);

  for (const { adr, markdown } of adrFiles(decisionsDir)) {
    const declared = owners.get(adr) ?? [];
    const codes = AdrMatrixDeclaration.positionCodesIn(markdown);
    for (const code of codes) {
      const id = MatrixRule.id(adr, code);
      if (declarations.has(id)) continue;
      const read = AdrMatrixDeclaration.parsePositions(markdown, id, code);
      const parsed =
        codes.filter((c) => c === code).length > 1
          ? {
              ...read,
              errors: [
                ...read.errors,
                `ADR-${adr}: declares more than one position table for ${code}`,
              ],
            }
          : read;
      declarations.set(
        id,
        declared.includes(code)
          ? parsed
          : {
              ...parsed,
              errors: [
                ...parsed.errors,
                undeclaredTable(
                  adr,
                  "a position table",
                  code,
                  givenElsewhere(code, byCode),
                ),
              ],
            },
      );
    }
  }
  return declarations;
}

class AdrDeclarationReader {
  static read = read;
  static readPositions = readPositions;
  static numbers = numbers;
}

export default AdrDeclarationReader;
