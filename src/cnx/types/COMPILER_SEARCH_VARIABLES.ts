/**
 * The environment variables that name folders GCC searches for the headers of
 * every file it reads (GCC manual, "Environment Variables Affecting GCC").
 * What a compiler run reads depends on them, though no argument names them.
 */
const COMPILER_SEARCH_VARIABLES: readonly string[] = [
  "CPATH",
  "C_INCLUDE_PATH",
  "CPLUS_INCLUDE_PATH",
];

export default COMPILER_SEARCH_VARIABLES;
