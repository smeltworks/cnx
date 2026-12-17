/**
 * A line marker in a preprocessing run's output: `# <line> "<file>" <flags>`,
 * or `#line <line> "<file>"`. The file is as the run wrote it, its escapes
 * kept.
 */
interface ILineMarker {
  readonly line: number;
  readonly file: string;
  /** `1` entering a file, `2` returning to one, `3` a system header, `4` extern "C" */
  readonly flags: readonly string[];
}

export default ILineMarker;
