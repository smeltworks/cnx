import type CompilationTokens from "../CompilationTokens";

/** Where the `occurrence`th token `text` is in `tokens`, counted from 0 */
function placeOf(
  tokens: CompilationTokens,
  text: string,
  occurrence = 0,
): number {
  let seen = 0;
  for (let index = 0; index < tokens.length; index++) {
    if (tokens.text(index) === text && seen++ === occurrence) return index;
  }
  throw new Error(`no ${text} #${occurrence}`);
}

export default placeOf;
