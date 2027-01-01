import type IWalkedFolder from "./IWalkedFolder";

/** What `FolderTree.below` found */
interface IFolderWalk {
  /** The folder and every folder below it, a parent before its children */
  readonly folders: readonly IWalkedFolder[];

  /**
   * Each folder the walk passed over, with what the system said of it: one
   * the run may not list, or one that went after its parent was listed. The
   * caller decides whether that is worth a word to the user.
   */
  readonly passedOver: readonly {
    readonly folder: string;
    readonly reason: string;
  }[];
}

export default IFolderWalk;
