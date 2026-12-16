/**
 * ADR-015: the read an E0381 leads to, and how its site reaches that read,
 * so one read reached at several sites, in one file or several, is reported
 * once. Not printed: the report kept names each other site in its help.
 */
interface IReadCause {
  /** The read: its file, position and variable */
  readonly read: string;
  /** How the site reaches it, without where: `the call to 'h.run'` */
  readonly use: string;
}

export default IReadCause;
