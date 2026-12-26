/** Why cnx stopped reading what a compiler prints before its run had ended */
type TCompilerStop =
  /** It printed nothing for the whole limit */
  | "silent"
  /** It printed now and then, and did not end */
  | "endless"
  /** It ended, and a program it started holds its output open */
  | "outputHeld";

export default TCompilerStop;
