import type TestPlace from "./TestPlace";
import type ITestProblem from "./types/ITestProblem";

/** Every problem of a run once, with the programs that have it. */
class Findings {
  private readonly found = new Map<string, string[]>();

  constructor(private readonly place: TestPlace) {}

  /** @param where - the program that has the problems, as a line names it */
  add(where: string, problems: readonly ITestProblem[]): void {
    for (const { path, message } of problems) {
      const about = path === null ? "all tests" : this.place.nameOf(path);
      const problem = `${about}\0${message}`;
      this.found.set(problem, [...(this.found.get(problem) ?? []), where]);
    }
  }

  /** Writes a line for each problem, and says how many there are. */
  print(log: (line: string) => void): number {
    for (const [problem, where] of this.found) {
      const [about, message] = problem.split("\0");
      log(`FAIL  ${about} [${where.join(", ")}] ${message}`);
    }
    return this.found.size;
  }
}

export default Findings;
