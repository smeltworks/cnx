import type TMacroExpansion from "../../../types/TMacroExpansion";

/**
 * #1688: the preprocessor's macro dump of one cnx file's own C includes.
 * `dump` is null when nothing could be preprocessed; `complete` is false when
 * any include was left out, so a name the file uses may be an unread macro.
 */
interface IHeaderMacroDump {
  readonly dump: string | null;
  /**
   * #1881: every header the file's own C includes brought in, nested ones
   * included, as resolved paths: the headers whose names the file sees.
   */
  readonly headerFiles: ReadonlySet<string>;
  /**
   * #2510 review: each macro defined again to another body without an
   * `#undef`, whose dump body is not the one C read before the second
   */
  readonly redefinedNames: ReadonlySet<string>;
  readonly complete: boolean;
  /**
   * Devin, #2746: each header the file's compile read, by path, to the names
   * it expanded in that header's own code (`MacroExpansions`)
   */
  readonly expandedNames: ReadonlyMap<
    string,
    ReadonlyMap<string, TMacroExpansion>
  >;
}

export default IHeaderMacroDump;
