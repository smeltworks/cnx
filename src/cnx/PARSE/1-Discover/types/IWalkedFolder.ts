/**
 * One folder of a walk, and the entries in it that are not folders and that
 * the walk wants
 */
interface IWalkedFolder {
  readonly folder: string;
  readonly files: readonly string[];
}

export default IWalkedFolder;
