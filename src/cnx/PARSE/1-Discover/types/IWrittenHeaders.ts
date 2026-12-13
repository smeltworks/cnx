import type IHeaderDirectives from "./IHeaderDirectives";

/**
 * #2745: the headers this run writes, and the headers whose includes reach
 * one. The run decides what such a header holds, so whatever an earlier run
 * left at its path, or nothing, must not decide how a header that includes
 * it reads. 1.2 hands the compiler each header that reaches one as text,
 * with every include of one left out.
 */
interface IWrittenHeaders {
  /** Each header the run writes, in either mode, by absolute path */
  readonly paths: readonly string[];
  /**
   * Each header whose includes reach one of `paths`, at any depth, by path,
   * with its directives as 1.1 read them
   */
  readonly includers: ReadonlyMap<string, IHeaderDirectives>;
}

export default IWrittenHeaders;
