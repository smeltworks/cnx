import type EHeaderLanguage from "../../1-Discover/types/EHeaderLanguage";

/**
 * #985, #1844: one header's own part of the translation unit 1.1 preprocessed
 * from every `.cnx` file's C includes, and the language 1.1 judged it.
 */
interface IRecoveredSlice {
  readonly text: string;
  readonly language: EHeaderLanguage;
  /**
   * The unit's include through which the compile entered it, or null for a
   * file met before any include (the toolchain's predefined macros)
   */
  readonly directive: string | null;
  /**
   * #985: whether 1.2 also read the file on its own, as a header the walk
   * reached. 1.3 declares such a file from that reading, once: its slice
   * declares nothing more.
   */
  readonly ownReading: boolean;
}

export default IRecoveredSlice;
