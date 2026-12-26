#!/usr/bin/env tsx
/**
 * The last step of each `antlr` script: a generated lexer's or parser's tables
 * are built on first use. See `scripts/parser-tables/ParserTables.ts`.
 *
 * Usage: tsx scripts/parser-tables.ts <generated lexer or parser>...
 */
import { readFileSync, writeFileSync } from "node:fs";

import ParserTables from "./parser-tables/ParserTables";

const files = process.argv.slice(2);
if (files.length === 0) {
  throw new Error("Name each lexer and parser the generation wrote.");
}
for (const file of files) {
  writeFileSync(
    file,
    ParserTables.onFirstUse(readFileSync(file, "utf-8"), file),
  );
}
