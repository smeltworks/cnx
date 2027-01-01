/** One include directive of a cnx text as written, and where it sits */
interface IIncludeDirectiveSite {
  readonly text: string;
  readonly line: number;
  readonly column: number;
}

export default IIncludeDirectiveSite;
