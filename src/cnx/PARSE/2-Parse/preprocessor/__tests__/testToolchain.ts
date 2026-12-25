import CompilerLocation from "../../../1-Discover/CompilerLocation";
import ToolchainDetector from "../ToolchainDetector";
import type IFoundToolchain from "../types/IFoundToolchain";
import type IFileSystem from "../../../../types/IFileSystem";
import type IToolchainSearch from "../../../../types/IToolchainSearch";
import ToolchainFolderLayouts from "../../../../utils/ToolchainFolderLayouts";

/**
 * A compiler's toolchain as a run finds it: located by 1.1's
 * `CompilerLocation` from the working directory, then read by
 * `ToolchainDetector`
 */
class TestToolchain {
  static find(
    compiler: string,
    fs: IFileSystem,
    search: IToolchainSearch = ToolchainFolderLayouts.current(),
  ): IFoundToolchain {
    return ToolchainDetector.of(
      CompilerLocation.of(compiler, process.cwd(), process.env, fs, search),
      fs,
      ToolchainDetector.versionOf,
    );
  }
}

export default TestToolchain;
