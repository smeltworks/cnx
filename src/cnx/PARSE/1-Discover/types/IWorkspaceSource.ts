/** One cnx file of an editor's workspace, as the search read it (#2938) */
interface IWorkspaceSource {
  readonly path: string;
  readonly source: string;
}

export default IWorkspaceSource;
