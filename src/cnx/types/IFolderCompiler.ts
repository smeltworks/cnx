/** A compiler a build tool's toolchain folder holds, and which tool's it is */
interface IFolderCompiler {
  readonly path: string;
  /** The build tool whose folder holds it: `PlatformIO`, `Arduino`, `ESP-IDF` */
  readonly tool: string;
}

export default IFolderCompiler;
