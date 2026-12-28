/** A header a file's text asks about with `__has_include` */
interface IAskedHeader {
  /** As written between the brackets or the quotes */
  readonly name: string;
  /** Asked as `"name"`, which looks beside the asking file first */
  readonly quoted: boolean;
}

export default IAskedHeader;
