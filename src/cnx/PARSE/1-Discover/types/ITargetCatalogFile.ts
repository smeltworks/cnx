/** ADR-049: the target catalog's text, read by 1.1 Discover, and where it was read */
interface ITargetCatalogFile {
  readonly path: string;
  readonly text: string;
  /**
   * The machine running the compile, as a catalog `host_platform`
   * (`BuildMachine.platform()`), which settles what `host` names (ADR-049)
   */
  readonly buildMachinePlatform: string;
}

export default ITargetCatalogFile;
