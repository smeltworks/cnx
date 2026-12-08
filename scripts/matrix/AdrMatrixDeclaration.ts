/**
 * Issue #1219: reads the severity table an ADR declares for its own matrix.
 *
 * The ADR owns its matrix because the ADR is what the failures are about:
 * #1179 is ADR-049 Q7 and #1173 is ADR-006, codegen bugs with no error code
 * that a diagnostic-keyed matrix could never see.
 *
 * Applicability lives here too. "No cell is exempt" cannot be literally true --
 * a division cannot appear in a file-scope initializer -- so `off` is the
 * recorded claim that a cell cannot exist, reviewed where design decisions are
 * already reviewed rather than assumed silently.
 */

import MatrixCell from "./MatrixCell";
import IMatrixDeclaration from "../types/IMatrixDeclaration";
import IMatrixTable from "../types/IMatrixTable";
import TMatrixContext from "../types/TMatrixContext";
import TMatrixRelationship from "../types/TMatrixRelationship";
import TMatrixSeverity from "../types/TMatrixSeverity";

/** Marks the hand-written severity table. Located by marker, not by heading. */
const SEVERITY_MARKER = "<!-- MATRIX-SEVERITY -->";

/**
 * #1731 review: marks the table of one of the ADR's rules, which only that
 * rule's provenance occupies (see MatrixRule).
 */
const RULE_MARKER =
  /<!-- MATRIX-SEVERITY (?:rule: ([a-z0-9-]+)|code: (\S+)) -->/g;

/**
 * #1618: marks a code's position table, occupied by the part of its statement
 * each diagnostic with that code reports.
 */
const POSITION_MARKER = /<!-- MATRIX-POSITION code: (\S+) -->/g;

/** Any severity marker: the ADR's own, a rule's or a code's. */
const ANY_MARKER = "<!-- MATRIX-SEVERITY";

/**
 * #2655: says an ADR that docs/error-codes.md's ADR column names holds no
 * matrix, so that an ADR whose last table was deleted cannot pass for one
 * that never had a table.
 */
const NONE_MARKER = "<!-- MATRIX-NONE -->";

/** What every marker starts with */
const MARKER_OPENING = "<!-- MATRIX-";

/** What every position marker starts with */
const POSITION_OPENING = "<!-- MATRIX-POSITION ";

/**
 * #2655: a marker an ADR carries: alone on its line, from the first column.
 * Prose that names a marker, in backticks or not, carries none.
 */
const MARKER_LINE =
  /^<!-- MATRIX-(?:SEVERITY(?: (?:rule: [a-z0-9-]+|code: \S+))?|POSITION code: \S+|NONE) -->[ \t]*$/;

/**
 * #2655: a line that starts like a marker, after any indent, blockquote or
 * list bullet, in any case and spacing, but is not one (MARKER_LINE): not
 * read, so a fault (scanFaults).
 */
const MARKER_LIKE = /^(?:[\s>*+-]|\d+[.)])*<!--\s*matrix-/i;

/**
 * #2655: each kind of matrix table, in its one home: the first cell of its
 * header row, as `slug` reads it, and how many cells each of its rows holds.
 * A severity table is the ADR-wide, a rule's or a code's; a position table
 * is a code's. Every test of where a table starts, what its header is and
 * whether a row is malformed reads its kind from here.
 */
const MATRIX_KINDS = {
  severity: { header: "context", width: 3 },
  position: { header: "position", width: 2 },
} as const;

/** A kind of matrix table (MATRIX_KINDS) */
type TMatrixKind = keyof typeof MATRIX_KINDS;

/**
 * What a table's search is for: a table of one kind, or, from a line that
 * starts like a marker but is not one, a table of any kind.
 */
type TMatrixSearch = TMatrixKind | "any";

/** An ATX heading: a table's search for its rows stops at one */
const HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;

/** A line that opens or closes a fenced code block: its fence characters */
const FENCE = /^\s*(`{3,}|~{3,})/;

/**
 * #2655: the one scan that decides which markers `markdown` carries: where
 * its fenced code blocks are, and which lines are markers. `text` is
 * `markdown` as every reader of a marker reads it:
 * - every line inside a fence is emptied, so a marker an ADR quotes in an
 *   example is never read as one it carries;
 * - a fence's own lines keep only their fence characters: they hold no
 *   marker, and a table still ends at one, so a table, a fenced block and a
 *   second table are not read as one table;
 * - a line outside a fence that names a marker but is not one (MARKER_LINE)
 *   loses each marker's opening, so prose that names a marker carries none;
 * - a line that starts like a marker but is not one (MARKER_LIKE) becomes
 *   the bare MARKER_OPENING: no marker, but the end of a table's search.
 *
 * Lines are kept, not removed, so a line read from `text` is the file's own.
 * `strayFence` is a fence that hides what its author meant to be read, or
 * null: one that never closes, which hides everything after it, or one still
 * open where a line opens another (`reopenedAt`), which hides everything up
 * to the next block's closing line. `strayMarkers` are the lines that start
 * like a marker but are not one (MARKER_LIKE). Lines count from 1.
 */
function scanMarkdown(markdown: string): {
  text: string;
  strayFence: { openedAt: number; reopenedAt: number | null } | null;
  strayMarkers: number[];
} {
  const lines = markdown.split("\n");
  let fence: string | null = null;
  let openedAt = 0;
  let reopened: { openedAt: number; reopenedAt: number } | null = null;
  const strayMarkers: number[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const match = FENCE.exec(line);
    if (match === null) {
      if (fence !== null) {
        lines[index] = "";
      } else if (MARKER_LINE.test(line)) {
        // A marker: kept as it is.
      } else if (MARKER_LIKE.test(line)) {
        // Read as no marker, but it still ends a table's search, so the
        // marker before it does not take the table under it.
        strayMarkers.push(index + 1);
        lines[index] = MARKER_OPENING;
      } else {
        lines[index] = line.replaceAll(MARKER_OPENING, "");
      }
      continue;
    }
    const fenceCharacters = match[1];
    if (fence === null) {
      fence = fenceCharacters;
      openedAt = index + 1;
    } else if (
      fenceCharacters[0] === fence[0] &&
      fenceCharacters.length >= fence.length
    ) {
      // Bare, the line closes the block. With an info string it is content,
      // as in CommonMark, but it is a block's opening line: the block before
      // it was never closed.
      if (line.trim() !== fenceCharacters) {
        reopened ??= { openedAt, reopenedAt: index + 1 };
        lines[index] = "";
        continue;
      }
      fence = null;
    } else {
      lines[index] = "";
      continue;
    }
    // A fence's own line keeps only its fence characters.
    lines[index] = fenceCharacters;
  }
  const unclosed = fence === null ? null : { openedAt, reopenedAt: null };
  return {
    text: lines.join("\n"),
    strayFence: reopened ?? unclosed,
    strayMarkers,
  };
}

/** `markdown` as every reader of a marker reads it (scanMarkdown) */
function markerText(markdown: string): string {
  return scanMarkdown(markdown).text;
}

/**
 * #2655: what the scan (scanMarkdown) found that hides a matrix, each a fault
 * rather than a silent loss: a stray fence, a line that starts like a marker
 * but is not one, and a matrix table no marker claims (unclaimedTables).
 */
function scanFaults(adr: string, markdown: string): string[] {
  const { text, strayFence, strayMarkers } = scanMarkdown(markdown);
  const faults = [
    ...strayMarkers.map(
      (line) =>
        `ADR-${adr}: line ${line} starts like a matrix marker but is not one the gate reads -- a marker stands alone on its line, from the first column, spelled exactly`,
    ),
    ...unclaimedTables(text.split("\n")).map(
      (line) =>
        `ADR-${adr}: the matrix table at line ${line} has no marker, so it is not read -- its marker stands alone on a line before it, spelled exactly, with no heading or other marker between them`,
    ),
  ];
  if (strayFence === null) return faults;
  const opened = `ADR-${adr}: the fenced block opened at line ${strayFence.openedAt}`;
  return [
    strayFence.reopenedAt === null
      ? `${opened} never closes, so nothing after it is read`
      : `${opened} is still open at line ${strayFence.reopenedAt}, which opens another, so nothing between them is read -- close the first; a block that shows a fence needs a longer fence of its own`,
    ...faults,
  ];
}

/** Whether `markdown` carries `marker` (scanMarkdown) */
function carries(markdown: string, marker: string): boolean {
  return markerText(markdown).includes(marker);
}

/** How many times `markdown` carries `marker` (scanMarkdown) */
function countOf(markdown: string, marker: string): number {
  return markerText(markdown).split(marker).length - 1;
}

/** Whether `markdown` carries a `<!-- MATRIX-NONE -->` line */
function declaresNoMatrix(markdown: string): boolean {
  return carries(markdown, NONE_MARKER);
}

function tableMarker(table: IMatrixTable): string {
  return `<!-- MATRIX-SEVERITY ${table.kind}: ${table.name} -->`;
}

/**
 * The rule and code tables, in the order the ADR declares them. The kind is
 * the marker's (`rule:` or `code:`), never re-derived from the name.
 */
function tablesIn(markdown: string): IMatrixTable[] {
  return [...markerText(markdown).matchAll(RULE_MARKER)].map((match) =>
    match[1] === undefined
      ? { kind: "code", name: match[2] }
      : { kind: "rule", name: match[1] },
  );
}

const SEVERITIES: readonly TMatrixSeverity[] = ["off", "warn", "error"];

/** Human spelling in the table ("top-level function") to the canonical slug. */
function slug(cell: string): string {
  return cell.trim().toLowerCase().replace(/\s+/g, "-");
}

function isContext(value: string): value is TMatrixContext {
  return (MatrixCell.CONTEXTS as readonly string[]).includes(value);
}

function isRelationship(value: string): value is TMatrixRelationship {
  return (MatrixCell.RELATIONSHIPS as readonly string[]).includes(value);
}

function isSeverity(value: string): value is TMatrixSeverity {
  return (SEVERITIES as readonly string[]).includes(value);
}

/** Split a markdown table row into trimmed cells. */
function splitRow(line: string): string[] {
  return line
    .replace(/^\s*\|/, "")
    .replace(/\|\s*$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  return /^\s*\|[\s:|-]+\|\s*$/.test(line);
}

/**
 * The rows of the first table of `kind` after `marker`, with their source
 * line. Every table kind's parser reads its rows here, so where a table
 * starts and ends is decided once (#1618 review).
 *
 * Prose or a list may sit between the marker and the table, but a heading or
 * another marker ends the search (#2655): a marker whose table was deleted
 * must not take the rows of the next section's table. The table starts at
 * the first row that can start one (startsTable). Once it has begun, it ends
 * where GFM ends it, at the first line that is not a table row, blank or not
 * (#2655): a table after a blank line is another table. A row directly
 * under it is one of its rows, as GFM renders it, so it is read and a wrong
 * one is reported. A matrix header (isMatrixHeader) ends it too: it starts
 * another table, which this marker does not claim.
 */
function tableRows(
  markdown: string,
  marker: string,
  kind: TMatrixKind,
): { line: string; cells: string[] }[] {
  const lines = markerText(markdown).split("\n");
  const markerAt = lines.findIndex((line) => line.startsWith(marker));
  return markerAt === -1 ? [] : rowsBelow(lines, markerAt, kind);
}

/**
 * The search tableRows describes, from the marker at `lines[markerAt]`, with
 * each row's index in `lines`. It is the one search: unclaimedTables runs it
 * from every marker to learn which tables a marker claims.
 */
function rowsBelow(
  lines: readonly string[],
  markerAt: number,
  search: TMatrixSearch,
): { line: string; cells: string[]; index: number }[] {
  const rows: { line: string; cells: string[]; index: number }[] = [];
  let started = false;
  for (let index = markerAt + 1; index < lines.length; index++) {
    const line = lines[index];
    if (!/^\s*\|/.test(line)) {
      if (started) break;
      if (HEADING.test(line) || line.startsWith(MARKER_OPENING)) break;
      continue;
    }
    if (isSeparatorRow(line)) continue;
    const cells = splitRow(line);
    if (started && isMatrixHeader(cells, "any")) break;
    if (!started && !startsTable(cells, search)) continue;
    started = true;
    rows.push({ line, cells, index });
  }
  return rows;
}

/**
 * Whether a table of `search` can start at the row `cells`: at a header,
 * known by its first cell alone, or else at the first row as wide as the
 * kind's rows, so a narrower stray table before it is not mistaken for it.
 * A header whose second column was deleted still starts the table, so its
 * short rows are reported rather than skipped while the walk runs on into
 * the next table. A search for any kind starts at any row.
 */
function startsTable(cells: readonly string[], search: TMatrixSearch): boolean {
  if (search === "any") return true;
  const { header, width } = MATRIX_KINDS[search];
  return slug(cells[0]) === header || cells.length >= width;
}

/**
 * #2655: whether `cells` are the header row of a matrix table of `search`:
 * its first cell is the kind's header, and it holds the cells a row of the
 * kind holds, as each parser skips it. A header is known by its first cell,
 * as the reader reads it, so one with a column added is still a matrix
 * table's. A narrower one is not, so `| Context | Behavior |` is prose.
 */
function isMatrixHeader(
  cells: readonly string[],
  search: TMatrixSearch,
): boolean {
  const kinds =
    search === "any" ? Object.values(MATRIX_KINDS) : [MATRIX_KINDS[search]];
  return kinds.some(
    ({ header, width }) => slug(cells[0]) === header && cells.length >= width,
  );
}

/**
 * #2655: the lines (from 1) of the matrix tables (MATRIX_HEADERS) in `lines`,
 * a scan's text, that no marker claims. A marker claims the rows its own
 * search reads (rowsBelow): a severity marker a severity table's, a position
 * marker a position table's. A line that starts like a marker but is not one
 * claims whatever table is under it, since it is already a fault. So a
 * misspelled marker no other rule recognizes, or a deleted one, leaves its
 * table unclaimed: a fault, not a matrix silently lost.
 */
function unclaimedTables(lines: readonly string[]): number[] {
  const claimed = new Set<number>();
  lines.forEach((line, index) => {
    const search = searchOf(line);
    if (search === null) return;
    for (const row of rowsBelow(lines, index, search)) {
      claimed.add(row.index);
    }
  });
  return lines.flatMap((line, index) =>
    /^\s*\|/.test(line) &&
    !claimed.has(index) &&
    isMatrixHeader(splitRow(line), "any")
      ? [index + 1]
      : [],
  );
}

/**
 * What the line's own search for its table is for (rowsBelow), or null for a
 * line that is no marker. A line that starts like a marker but is not one
 * (the bare MARKER_OPENING) searches for a table of any kind.
 */
function searchOf(line: string): TMatrixSearch | null {
  if (line === MARKER_OPENING) return "any";
  if (line.startsWith(ANY_MARKER)) return "severity";
  if (line.startsWith(POSITION_OPENING)) return "position";
  return null;
}

/**
 * Parse the severity table for one ADR, or for one of its rule or code tables.
 *
 * An unrecognized context, relationship or severity is an ERROR rather than a
 * skipped row. Silently ignoring a typo would turn the declared cell into `off`
 * -- the author would believe a cell was gated while nothing checked it, which
 * is the exact failure mode this tool exists to remove.
 */
function parse(
  markdown: string,
  adr: string,
  table?: IMatrixTable,
): IMatrixDeclaration {
  const severities = new Map<string, TMatrixSeverity>();
  const errors: string[] = [];
  const marker = table === undefined ? SEVERITY_MARKER : tableMarker(table);

  for (const { line, cells } of tableRows(markdown, marker, "severity")) {
    if (cells.length < MATRIX_KINDS.severity.width) {
      errors.push(
        `ADR-${adr}: malformed row "${line.trim()}" (expected context | relationship | severity)`,
      );
      continue;
    }
    if (isMatrixHeader(cells, "severity")) continue;

    const [rawContext, rawRelationship, rawSeverity] = cells;

    const context = slug(rawContext);
    const relationship = slug(rawRelationship);
    const severity = slug(rawSeverity);

    if (!isContext(context)) {
      errors.push(
        `ADR-${adr}: unknown context "${rawContext}" (expected one of ${MatrixCell.CONTEXTS.join(", ")})`,
      );
      continue;
    }
    if (!isRelationship(relationship)) {
      errors.push(
        `ADR-${adr}: unknown relationship "${rawRelationship}" (expected one of ${MatrixCell.RELATIONSHIPS.join(", ")})`,
      );
      continue;
    }
    if (!isSeverity(severity)) {
      errors.push(
        `ADR-${adr}: unknown severity "${rawSeverity}" (expected off, warn or error)`,
      );
      continue;
    }

    const key = MatrixCell.key(context, relationship);
    if (severities.has(key)) {
      errors.push(
        `ADR-${adr}: cell "${context} / ${relationship}" declared more than once`,
      );
      continue;
    }
    severities.set(key, severity);
  }

  return { adr, severities, errors };
}

/** The codes an ADR declares a position table for, in order. */
function positionCodesIn(markdown: string): string[] {
  return [...markerText(markdown).matchAll(POSITION_MARKER)].map(
    (match) => match[1],
  );
}

/**
 * #2655: whether the ADR declares a matrix: an ADR-wide, rule, code or
 * position table. A `<!-- MATRIX-NONE -->` line cannot stand beside any.
 */
function declaresMatrix(markdown: string): boolean {
  return carries(markdown, ANY_MARKER) || positionCodesIn(markdown).length > 0;
}

/**
 * #1618: parse one code's `| Position | Severity |` table. Like a code table,
 * it declares every position: a row left out is an error, not `off`.
 */
function parsePositions(
  markdown: string,
  id: string,
  code: string,
): IMatrixDeclaration {
  const severities = new Map<string, TMatrixSeverity>();
  const errors: string[] = [];
  const marker = `<!-- MATRIX-POSITION code: ${code} -->`;

  for (const { line, cells } of tableRows(markdown, marker, "position")) {
    if (cells.length < MATRIX_KINDS.position.width) {
      errors.push(
        `ADR-${id}: malformed row "${line.trim()}" (expected position | severity)`,
      );
      continue;
    }
    if (isMatrixHeader(cells, "position")) continue;
    const [rawPosition, rawSeverity] = cells;
    const position = slug(rawPosition);
    const severity = slug(rawSeverity);
    if (!MatrixCell.isPosition(position)) {
      errors.push(
        `ADR-${id}: unknown position "${rawPosition}" (expected one of ${MatrixCell.POSITIONS.join(", ")})`,
      );
      continue;
    }
    if (!isSeverity(severity)) {
      errors.push(
        `ADR-${id}: unknown severity "${rawSeverity}" (expected off, warn or error)`,
      );
      continue;
    }
    if (severities.has(position)) {
      errors.push(`ADR-${id}: position "${position}" declared more than once`);
      continue;
    }
    severities.set(position, severity);
  }

  for (const position of MatrixCell.POSITIONS) {
    if (!severities.has(position)) {
      errors.push(`ADR-${id}: leaves position "${position}" undeclared`);
    }
  }
  return { adr: id, severities, errors };
}

/** Severity for a cell; undeclared cells are `off`. */
function severityOf(
  declaration: IMatrixDeclaration,
  context: TMatrixContext,
  relationship: TMatrixRelationship,
): TMatrixSeverity {
  return (
    declaration.severities.get(MatrixCell.key(context, relationship)) ?? "off"
  );
}

class AdrMatrixDeclaration {
  static readonly SEVERITY_MARKER = SEVERITY_MARKER;
  static readonly NONE_MARKER = NONE_MARKER;
  static declaresNoMatrix = declaresNoMatrix;
  static declaresMatrix = declaresMatrix;
  static carries = carries;
  static countOf = countOf;
  static scanFaults = scanFaults;
  static tablesIn = tablesIn;
  static parse = parse;
  static positionCodesIn = positionCodesIn;
  static parsePositions = parsePositions;
  static severityOf = severityOf;
}

export default AdrMatrixDeclaration;
