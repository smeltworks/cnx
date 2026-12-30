import type IWrittenName from "./IWrittenName";

/**
 * The calls one declaration of a file writes: ADR-030's per-file half,
 * collected by 1.3 Declare. Each callee is held as written. Which function it
 * is needs every file's declarations and the locals in view where it is
 * written, so 1.4 Resolve decides (`CallGraph`).
 */
interface IWrittenCalls {
  /** The path of the scope the declaration is in, `""` at file scope */
  readonly scopePath: string;
  /**
   * The name of the function whose signature and body write the calls, or
   * null for any other declaration, whose initializer or size writes them
   */
  readonly inFunction: string | null;
  /**
   * What each call calls, as written before its arguments (`f`, `this.f`,
   * `S.f`, `global.f`), in source order. Its `at` is where the call is
   * written.
   */
  readonly callees: ReadonlyArray<IWrittenName>;
}

export default IWrittenCalls;
