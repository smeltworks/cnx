/**
 * Re-take the measurement `HeaderParser.parseC` cites.
 *
 * That doc comment justifies removing the C parser's error listeners with three
 * counts over `tests/`. Counts drift with every fixture added -- they moved from
 * 1698/1444/1522 to 1700/1444/1524 inside a single session -- so a reader who
 * cannot re-run them can only trust or ignore them (#1306 review). This is the
 * command it cites.
 *
 * `CHeaderSyntaxErrors` builds its own lexer and parser deliberately, and that
 * is NOT a duplicate of `HeaderParser`. The two want opposite things from the
 * same pipeline: production SUPPRESSES these errors, and the whole job here is
 * to COUNT what the suppression hides. Routing this through `HeaderParser`
 * would measure zero.
 *
 *     npm run measure:header-parse-errors
 */

import { readFileSync } from "fs";

import CHeaderSyntaxErrors from "./utils/CHeaderSyntaxErrors";
import ToolProcess from "./utils/ToolProcess";

/** Every `.h` under `tests/`, the corpus the cited counts are taken over. */
function headerFiles(): string[] {
  return ToolProcess.outputOf("find", ["tests", "-name", "*.h"])
    .trim()
    .split("\n")
    .filter((line) => line.length > 0);
}

/**
 * Whether the header carries `extern "C"` under an `#ifdef __cplusplus` guard --
 * the construct the C grammar cannot accept and a C build never reaches.
 */
function hasCppGuard(source: string): boolean {
  return source.includes("#ifdef __cplusplus") && source.includes('extern "C"');
}

function main(): void {
  const files = headerFiles();
  let guarded = 0;
  let erroring = 0;

  for (const file of files) {
    const source = readFileSync(file, "utf8");
    if (hasCppGuard(source)) guarded += 1;
    if (CHeaderSyntaxErrors.count(source) > 0) erroring += 1;
  }

  const pct = ((erroring / files.length) * 100).toFixed(1);
  console.log(`C headers under tests/:            ${files.length}`);
  console.log(`carrying an #ifdef __cplusplus
  guard around extern "C":         ${guarded}`);
  console.log(`producing >= 1 syntax error:       ${erroring} (${pct}%)`);
}

main();
