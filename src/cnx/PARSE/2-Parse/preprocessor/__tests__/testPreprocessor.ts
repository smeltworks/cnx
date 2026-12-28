import Installation from "../../../1-Discover/Installation";
import NodeFileSystem from "../../../1-Discover/NodeFileSystem";
import type IFileSystem from "../../../../types/IFileSystem";
import Preprocessor from "../Preprocessor";
import type PreprocessCache from "../PreprocessCache";
import type IPreprocessCacheEntry from "../types/IPreprocessCacheEntry";
import type IUnitCacheEntry from "../types/IUnitCacheEntry";
import Write from "../../../../WRITE/1-Write/Write";
import type IAnsweringToolchain from "../types/IAnsweringToolchain";
import type IToolchain from "../types/IToolchain";
import ToolchainDetector from "../ToolchainDetector";
import TestToolchain from "./testToolchain";

/** `toolchain` as one run reads with it. The host's keeps every answer (`ToolchainProbes`). */
function answering(toolchain: IToolchain): IAnsweringToolchain {
  const searched = ToolchainDetector.getDefaultIncludePaths(toolchain);
  return {
    ...toolchain,
    version: () => ToolchainDetector.versionOf(toolchain.cc) ?? null,
    defaultIncludePaths: () => searched,
    openedPathFlags: (directory) =>
      ToolchainDetector.openedPathFlags(toolchain, directory),
  };
}

/** The host's gcc run, as the transpiler builds one for a `host` target (#1713) */
function testPreprocessor(
  fs: IFileSystem = NodeFileSystem.instance,
  toolchain: IToolchain | null = TestToolchain.find("gcc", fs).toolchain,
  cache: PreprocessCache<IPreprocessCacheEntry> | null = null,
  unitCache: PreprocessCache<IUnitCacheEntry> | null = null,
  headerFreeDirectory: string = Installation.headerFreeDirectory(fs),
): Preprocessor {
  return new Preprocessor(fs, toolchain && answering(toolchain), {
    headerFreeDirectory,
    cache,
    unitCache,
    writer: Write.compilerRunWriter(fs),
  });
}

export default testPreprocessor;
