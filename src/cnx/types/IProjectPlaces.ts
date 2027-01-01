/**
 * #2151: where the project that holds a cnx file puts that file's generated
 * output, as the project's own config names it. A run started in another
 * project writes the file there too, so one source has one set of generated
 * files, whichever project compiled it last.
 */
interface IProjectPlaces {
  /** The project's root; undefined when no project marker is above the file */
  readonly root: string | undefined;
  /** The directory its config names for `.c`/`.cpp`; unset is beside the source */
  readonly outDir?: string;
  /** The directory its config names for headers; unset is where the `.c` goes */
  readonly headerOutDir?: string;
}

export default IProjectPlaces;
