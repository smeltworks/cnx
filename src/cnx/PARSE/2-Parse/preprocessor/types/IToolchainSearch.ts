/**
 * What a search for a compiler by its bare name reads from the machine: the
 * user's home folder, the variables that move a build tool's folder, and the
 * platform, which decides where the Arduino tools keep theirs. A test passes
 * its own, so no search reads the real home folder.
 */
interface IToolchainSearch {
  readonly home: string;
  readonly variables: Readonly<Record<string, string | undefined>>;
  readonly platform: string;
}

export default IToolchainSearch;
