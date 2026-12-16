/**
 * ADR-015: the read an E0381 leads to, and how its site reaches that read,
 * so one read reached at several sites is reported once
 */
interface IReadCause {
  /** The read: its file, position and variable */
  readonly read: string;
  /** How the site reaches it, as a help names it: `the call to 'h.run' at 11:2` */
  readonly use: string;
}

export default IReadCause;
