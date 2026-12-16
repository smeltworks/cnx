import type IToolchainSearch from "./IToolchainSearch";

/** One build tool's toolchain folder, and the levels from it to each `bin` */
interface IToolchainLayout {
  readonly tool: string;
  readonly root: (search: IToolchainSearch) => string;
  /** Each level below the root; `ToolchainFolderLayouts.ANY` is any folder */
  readonly levels: readonly string[];
  /** The command that writes a compile database where cnx reads one, if any */
  readonly database?: string;
}

export default IToolchainLayout;
