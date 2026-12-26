import CompilerLocation from "../cnx/PARSE/1-Discover/CompilerLocation";
import ToolchainDetector from "../cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";
import type IFoundToolchain from "../cnx/PARSE/2-Parse/preprocessor/types/IFoundToolchain";
import type IFileSystem from "../cnx/types/IFileSystem";
import ToolchainFolderLayouts from "../cnx/utils/ToolchainFolderLayouts";

/**
 * The toolchain of a compiler named on this machine: found where 1.1 finds
 * every compiler (`CompilerLocation`), from where the run starts, and run
 * only as that file. Finding it starts nothing. The host constructs each
 * compiler run through this.
 */
class MachineToolchain {
  static find(compiler: string, fs: IFileSystem): IFoundToolchain {
    return ToolchainDetector.of(
      CompilerLocation.of(
        compiler,
        process.cwd(),
        process.env,
        fs,
        ToolchainFolderLayouts.current(),
      ),
      fs,
    );
  }
}

export default MachineToolchain;
