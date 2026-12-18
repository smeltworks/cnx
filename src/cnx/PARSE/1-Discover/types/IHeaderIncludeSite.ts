import type IDirectiveLine from "../../../types/IDirectiveLine";

/**
 * #2745: one `#include` of a named file in a header, and the file discovery
 * resolved it to
 */
interface IHeaderIncludeSite {
  readonly directive: IDirectiveLine;
  /** The file it names, as written */
  readonly path: string;
  /** Whether it names it in quotes, rather than in angle brackets */
  readonly isLocal: boolean;
  /** The file it resolved to, by absolute path, or null when discovery found none */
  readonly target: string | null;
}

export default IHeaderIncludeSite;
