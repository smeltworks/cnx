/**
 * #2151: where a project's own run, started at one of its files, writes what
 * it generates. Read by the host from that project's config.
 */
interface IProjectPlaces {
  /** The directory its source files go to */
  readonly outDir: string;
  /** The directory its headers go to; `outDir` when it names none */
  readonly headerOutDir?: string;
  /** The file its entry's source is written as, when its config names one */
  readonly entryOutput?: string;
}

export default IProjectPlaces;
