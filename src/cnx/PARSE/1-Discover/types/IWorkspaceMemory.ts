import type IIncludeDirectiveSite from "./IIncludeDirectiveSite";
import type IRememberedFolder from "./IRememberedFolder";

/**
 * What a source run's search of an editor's workspace read (#2938), which
 * the next run's search reads again only where it changed. An editor asks on
 * every change, and the workspace's other files seldom differ between two.
 */
interface IWorkspaceMemory {
  /** Each folder's listing, by path (see `FolderTree`) */
  readonly folders: Map<string, IRememberedFolder>;

  /**
   * Each cnx file's include directives, by path, with the text they were
   * read from. They are that text's alone, so they hold while the text does.
   */
  readonly directives: Map<
    string,
    {
      readonly source: string;
      readonly directives: readonly IIncludeDirectiveSite[];
    }
  >;
}

export default IWorkspaceMemory;
