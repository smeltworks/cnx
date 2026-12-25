/** A program that a check, or a test of one, starts and waits for. */
class ToolProcess {
  /**
   * How long one may run, in milliseconds. A program that is stopped fails its
   * check, so only one that hangs may reach this. The checks run at low
   * priority: what they start waits while other programs use the machine, and
   * limits of 5 to 30 s failed healthy work there. The longest run, cppcheck
   * over 1,700 files, takes about a minute alone on a fast core. Slower
   * machines need several times that, and run it beside other tools.
   */
  static readonly TIME_LIMIT = 30 * 60 * 1000;
}

export default ToolProcess;
