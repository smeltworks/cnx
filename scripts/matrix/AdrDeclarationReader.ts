/**
 * Issue #1219: reads every ADR's declared matrix from a decisions directory.
 *
 * Separate from the CLI so the drop/keep decision is testable. That decision is
 * load-bearing: an ADR silently dropped here takes every obligation it declared
 * with it, and the gate still reports "satisfied".
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import AdrColumn from "../diagnostics/AdrColumn";
import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import AdrMatrixDeclaration from "./AdrMatrixDeclaration";
import MatrixCell from "./MatrixCell";
import MatrixRule from "./MatrixRule";
import IMatrixDeclaration from "../types/IMatrixDeclaration";
import IMatrixTable from "../types/IMatrixTable";

const ADR_FILENAME = /^adr-(\d{3})-.*\.md$/;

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
 * #2655: why ADR `adr` may not hold a code or position table for `code`, or
 * `null` when it may. A code whose ADR cell has a fault is left to that
 * fault, which the gate reports.
 */
function tableFault(
  column: AdrColumn,
  adr: string,
  code: string,
): string | null {
  if (column.hasFault(code) || column.adrsOf(code).includes(adr)) return null;
  if (column.isRetired(code)) return "which docs/error-codes.md retires";
  if (!column.lists(code)) return "which docs/error-codes.md does not list";
  const adrs = column.adrsOf(code);
  return adrs.length === 0
    ? "which docs/error-codes.md gives to no ADR"
    : `which docs/error-codes.md gives to ${adrs.map((n) => `ADR-${n}`).join(", ")}`;
}

/** #2655: a table for the same rule or code a second time in one ADR */
function repeatedTable(
  adr: string,
  table: IMatrixTable,
  tables: readonly IMatrixTable[],
): string[] {
  const count = tables.filter(
    (other) => other.kind === table.kind && other.name === table.name,
  ).length;
  return count > 1
    ? [
        `ADR-${adr}: declares more than one ${table.kind} table for ${table.name}`,
      ]
    : [];
}

/**
 * The table `table` declares in ADR `adr`: its cells, a cell it leaves
 * undeclared, and a second table for the same rule or code (#2655: `parse`
 * reads the first marker, so a second table would be read as the first).
 */
function readTable(
  adr: string,
  markdown: string,
  table: IMatrixTable,
  tables: readonly IMatrixTable[],
): IMatrixDeclaration {
  const ruleId = MatrixRule.id(adr, table.name);
  if (table.kind === "code" && !DiagnosticManifest.isCode(table.name)) {
    return {
      adr: ruleId,
      severities: new Map(),
      errors: [`ADR-${adr}: \`code: ${table.name}\` is not a diagnostic code`],
    };
  }
  const parsed = AdrMatrixDeclaration.parse(markdown, ruleId, table);
  const errors = [
    ...parsed.errors,
    ...(table.kind === "code" && parsed.severities.size > 0
      ? undeclaredCells(parsed)
      : []),
    ...repeatedTable(adr, table, tables),
  ];
  return parsed.severities.size > 0 || errors.length > 0
    ? { ...parsed, errors }
    : {
        ...parsed,
        errors: [noCellRead(ruleId)],
      };
}

/**
 * The fault for a `MATRIX-SEVERITY` marker no cell was read under. Its table
 * must follow it before the next heading or marker (AdrMatrixDeclaration), so
 * a marker whose table was deleted takes no other table's rows (#2655).
 */
function noCellRead(id: string): string {
  return `ADR-${id}: MATRIX-SEVERITY marker present but no cell could be read -- its table must follow it, before the next heading or marker`;
}

/** `declaration` with `error` added */
function withError(
  declaration: IMatrixDeclaration,
  error: string,
): IMatrixDeclaration {
  return { ...declaration, errors: [...declaration.errors, error] };
}

/**
 * #2655: the one message for a code the column gives ADR `adr` that has no
 * table. An ADR without a matrix may instead say it has none, so its message
 * names both, except for a code a cell gives several ADRs, for which the line
 * stands in for nothing (`lineMayStandFor`).
 */
function missingTable(
  adr: string,
  code: string,
  hasMatrix: boolean,
  column: AdrColumn,
): string {
  const table = `no <!-- MATRIX-SEVERITY code: ${code} --> table`;
  const given = `ADR-${adr}: docs/error-codes.md gives it ${code}, but it has ${table}`;
  if (hasMatrix) return given;
  if (lineMayStandFor(column, code, hasMatrix)) {
    return `${given} and no ${AdrMatrixDeclaration.NONE_MARKER} line`;
  }
  return `${given} -- its cell names several ADRs, each of which holds a table for it, so a ${AdrMatrixDeclaration.NONE_MARKER} line does not stand for one`;
}

/**
 * #2655: whether a `<!-- MATRIX-NONE -->` line could stand for `code`'s table
 * in ADR `adr`: only in an ADR with no matrix, and only for a code its cell
 * gives that ADR alone. docs/error-codes.md defines a cell with several ADRs
 * as one where each holds a table for the code.
 */
function lineMayStandFor(
  column: AdrColumn,
  code: string,
  hasMatrix: boolean,
): boolean {
  return !hasMatrix && column.adrsOf(code).length === 1;
}

/**
 * #2655: what is wrong with ADR `adr`'s `<!-- MATRIX-NONE -->` line, if it
 * has one (`noMatrixLine`). The line says the ADR has no matrix, so it cannot
 * stand beside one (`hasMatrix`), and it stands for the codes the column
 * gives the ADR, so it cannot outlive them. A column with a fault is reported
 * first: until the fault is fixed, which ADRs its cells name is not known.
 */
function noMatrixLineFaults(
  adr: string,
  hasMatrix: boolean,
  noMatrixLine: boolean,
  column: AdrColumn,
): string[] {
  if (!noMatrixLine) return [];
  const line = `a ${AdrMatrixDeclaration.NONE_MARKER} line`;
  const faults: string[] = [];
  if (hasMatrix) {
    faults.push(
      `ADR-${adr}: has ${line} and a MATRIX-SEVERITY or MATRIX-POSITION table -- the line says it has no table for the codes docs/error-codes.md gives it, so keep one of them`,
    );
  }
  if (column.faults.length === 0 && column.codesGivenTo(adr).length === 0) {
    faults.push(
      `ADR-${adr}: has ${line}, but docs/error-codes.md gives it no code -- remove the line`,
    );
  }
  return faults;
}

/**
 * The ADR's own table (`<!-- MATRIX-SEVERITY -->`), or null when it has none.
 * A marker with nothing readable under it is kept, with the fault. #2655: so
 * is a second table, which `parse` would never read, as for a code table.
 */
function adrWideDeclaration(
  adr: string,
  markdown: string,
): IMatrixDeclaration | null {
  const parsed = AdrMatrixDeclaration.parse(markdown, adr);
  const declaration =
    AdrMatrixDeclaration.countOf(
      markdown,
      AdrMatrixDeclaration.SEVERITY_MARKER,
    ) > 1
      ? withError(parsed, `ADR-${adr}: declares more than one ADR-wide table`)
      : parsed;
  if (declaration.severities.size > 0 || declaration.errors.length > 0) {
    return declaration;
  }
  if (
    !AdrMatrixDeclaration.carries(
      markdown,
      AdrMatrixDeclaration.SEVERITY_MARKER,
    )
  ) {
    return null;
  }
  return {
    ...declaration,
    errors: [noCellRead(adr)],
  };
}

/**
 * Parse the matrix declaration out of every `adr-NNN-*.md` in `decisionsDir`,
 * keyed by MatrixRule id: the ADR's own table, and one per rule or code table.
 * `column` is docs/error-codes.md's ADR column (ErrorCodeRegistry.adrColumn).
 * It is required: a default that skipped it would let a code table gate a
 * code no ADR states, which is #2655.
 *
 * An ADR that HAS a marker is always included, even when nothing could be
 * read from it -- "declares a matrix I could not parse" and "declares no
 * matrix" are different facts, and only the first is a fault. Collapsing them
 * is how a malformed table removes every obligation without a word.
 *
 * An ADR with no matrix -- no `MATRIX-SEVERITY` or `MATRIX-POSITION` table
 * outside a fenced code block -- declares no table. #2655: if the column
 * gives it a code, it must say so with a `<!-- MATRIX-NONE -->` line, or
 * each code it is given is a fault; otherwise it takes no part.
 */
function read(
  decisionsDir: string,
  column: AdrColumn,
): Map<string, IMatrixDeclaration> {
  const declarations = new Map<string, IMatrixDeclaration>();

  for (const { adr, markdown } of adrFiles(decisionsDir)) {
    const tables = AdrMatrixDeclaration.tablesIn(markdown);
    for (const table of tables) {
      const ruleId = MatrixRule.id(adr, table.name);
      if (declarations.has(ruleId)) continue;
      declarations.set(ruleId, readTable(adr, markdown, table, tables));
    }

    // #1620, #2655: every code docs/error-codes.md gives this ADR needs its
    // own table, and every code table must be for a code it gives this ADR.
    // A code given to several ADRs needs a table in each, since a fixture
    // fills only the tables of the ADRs its tag names. Without the first
    // rule, a code with no table would be gated by nothing; without the
    // second, a table would hold this ADR's fixtures to a rule its text does
    // not state. Only a `<!-- MATRIX-NONE -->` line in an ADR with no matrix
    // lets a code go without a table, and only a code its cell gives this ADR
    // alone.
    const hasMatrix = AdrMatrixDeclaration.declaresMatrix(markdown);
    const noMatrixLine = AdrMatrixDeclaration.declaresNoMatrix(markdown);
    const codeTables = tables
      .filter((t) => t.kind === "code" && DiagnosticManifest.isCode(t.name))
      .map((t) => t.name);
    for (const code of column.codesGivenTo(adr)) {
      if (codeTables.includes(code)) continue;
      if (noMatrixLine && lineMayStandFor(column, code, hasMatrix)) continue;
      const codeId = MatrixRule.id(adr, code);
      declarations.set(codeId, {
        adr: codeId,
        severities: new Map(),
        errors: [missingTable(adr, code, hasMatrix, column)],
      });
    }
    for (const code of new Set(codeTables)) {
      const cause = tableFault(column, adr, code);
      if (cause === null) continue;
      const codeId = MatrixRule.id(adr, code);
      declarations.set(
        codeId,
        withError(
          declarations.get(codeId)!,
          undeclaredTable(adr, "a table", code, cause),
        ),
      );
    }

    const adrWide = adrWideDeclaration(adr, markdown);
    const fileFaults = [
      ...AdrMatrixDeclaration.scanFaults(adr, markdown),
      ...noMatrixLineFaults(adr, hasMatrix, noMatrixLine, column),
    ];
    if (adrWide !== null || fileFaults.length > 0) {
      declarations.set(
        adr,
        fileFaults.reduce(
          withError,
          adrWide ?? { adr, severities: new Map(), errors: [] },
        ),
      );
    }
  }

  return declarations;
}

/**
 * #1618: every ADR's position tables, keyed by MatrixRule id ("024 E0869").
 * A table for a code docs/error-codes.md does not give its ADR (`column`, as
 * `read` takes it) would gate a code its text does not state, so it is an
 * error like a code table's.
 */
function readPositions(
  decisionsDir: string,
  column: AdrColumn,
): Map<string, IMatrixDeclaration> {
  const declarations = new Map<string, IMatrixDeclaration>();

  for (const { adr, markdown } of adrFiles(decisionsDir)) {
    const codes = AdrMatrixDeclaration.positionCodesIn(markdown);
    for (const code of codes) {
      const id = MatrixRule.id(adr, code);
      if (declarations.has(id)) continue;
      const read = AdrMatrixDeclaration.parsePositions(markdown, id, code);
      const parsed =
        codes.filter((c) => c === code).length > 1
          ? withError(
              read,
              `ADR-${adr}: declares more than one position table for ${code}`,
            )
          : read;
      const cause = tableFault(column, adr, code);
      declarations.set(
        id,
        cause === null
          ? parsed
          : withError(
              parsed,
              undeclaredTable(adr, "a position table", code, cause),
            ),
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
