import CompilerLocation from "../../../1-Discover/CompilerLocation";
import ToolchainDetector from "../ToolchainDetector";
import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import type IFoundToolchain from "../types/IFoundToolchain";
import type IToolchain from "../types/IToolchain";
import type IFileSystem from "../../../../types/IFileSystem";
import type IToolchainSearch from "../../../../types/IToolchainSearch";
import ToolchainFolderLayouts from "../../../../utils/ToolchainFolderLayouts";

/**
 * A compiler's toolchain as a run finds it: located by 1.1's
 * `CompilerLocation` from the working directory, then described by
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
    );
  }

  /** The machine's clang, or null when it has none */
  static clang(): IToolchain | null {
    return (
      ["clang", "clang-18"]
        .map((name) => TestToolchain.find(name, NodeFileSystem.instance))
        .find((found) => found.toolchain !== null)?.toolchain ?? null
    );
  }
}

export default TestToolchain;
