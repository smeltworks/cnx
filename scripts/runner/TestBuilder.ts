import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import DependencyList from "../../src/cnx/utils/DependencyList";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import ProgramTarget from "../ProgramTarget";
import TargetMatrix from "../TargetMatrix";
import TargetXfails from "../TargetXfails";
import TestMarkers from "../TestMarkers";
import type TTestMode from "../types/TTestMode";
import FixtureProgram from "../utils/FixtureProgram";
import GccArguments from "../utils/GccArguments";
import type ProcessPool from "../utils/ProcessPool";
import SourceModule from "../utils/SourceModule";
import ToolProcess from "../utils/ToolProcess";
import CnxLaunch from "./CnxLaunch";
import Programs from "./Programs";
import TestList from "./TestList";
import type TestPlace from "./TestPlace";
import type IProgram from "./types/IProgram";
import type ITest from "./types/ITest";
import type ITestProblem from "./types/ITestProblem";

/** What the objects of the hand-written files are called */
const HAND_WRITTEN = "hand-written-";
/** `report.c` and `report.h` are the runner's code, wherever the tests are */
const RUNNER = join(SourceModule.rootDir, "scripts/runner");
const RESULT = /\n@result (\d+)\n/;
/** The target that a unit's list of what it includes is written for */
const INCLUDER = "unit";

/**
 * Builds a program of tests that must pass: one launch of cnx, one compile of
 * each file that it wrote, and for the host one run.
 */
class TestBuilder {
  /** What each executed test printed, by the program's name and its path */
  readonly printed = new Map<string, ReadonlyMap<string, string>>();
  /** The `.expected` files that a program was compared with */
  readonly compared = new Set<string>();
  /** The programs that were compared with nothing: cnx refused their launch */
  readonly refused = new Set<string>();

  constructor(
    private readonly place: TestPlace,
    private readonly matrix: TargetMatrix,
    private readonly pool: ProcessPool,
    private readonly isUpdate: boolean,
    /** Nothing is compiled or run: only what cnx writes is checked */
    private readonly isTranspileOnly: boolean,
  ) {}

  async problems(program: IProgram): Promise<ITestProblem[]> {
    const { target, mode, tests } = program;
    // What must fail there fails when it is compiled, or when it is run
    if (this.isTranspileOnly || !Programs.mustFail(tests[0], target, mode)) {
      return this.build(program, true);
    }
    // It is alone here, and its marker says how it fails
    const strict = await this.build(program, true);
    const found =
      strict.length === 0
        ? null
        : strict.map((problem) => problem.message).join("\n");
    const { xfails, path } = tests[0];
    const cell = TargetXfails.settle(
      target,
      mode,
      found,
      "compiled",
      xfails,
      this.matrix,
    );
    if (cell.outcome === "failed") {
      return [{ path, message: cell.detail ?? "failed" }];
    }
    // The marker excuses a warning, and not what the program then does
    return target === TargetMatrix.HOST && tests[0].isExecuted
      ? this.build(program, false)
      : [];
  }

  private async build(
    program: IProgram,
    isWarningError: boolean,
  ): Promise<ITestProblem[]> {
    const refusal = await this.transpile(program);
    if (refusal !== null) {
      this.refused.add(program.name);
      return [refusal];
    }
    const compared = this.compare(program);
    if (this.isTranspileOnly) return compared;
    if (!program.tests.some((test) => test.isCompiled)) return compared;
    const compiled = await this.compile(program, isWarningError);
    const isRun =
      program.target === TargetMatrix.HOST &&
      program.tests.some((test) => test.isExecuted);
    if (compiled.length > 0 || !isRun) return [...compared, ...compiled];
    return [...compared, ...(await this.execute(program))];
  }

  private async transpile(program: IProgram): Promise<ITestProblem | null> {
    const { failure, stdout } = await CnxLaunch.run(
      this.place,
      program,
      this.pool,
    );
    if (failure !== null) {
      const said = TestBuilder.said(failure);
      const errors = said.slice(Math.max(0, said.search(/^Error: /m)));
      return TestBuilder.ofAll(program, `cnx refused it:\n${errors}`);
    }
    const strays = this.strays(program, stdout);
    if (strays.length > 0) {
      for (const stray of strays) rmSync(stray, { force: true });
      const names = strays.map((stray) => this.place.nameOf(stray)).join(", ");
      return TestBuilder.ofAll(
        program,
        `cnx wrote ${names} beside its source. A file that a test with a program of its own includes has to be in the test's folder, or below it`,
      );
    }
    // A test that names another target would silently move them all to it
    const target = /^Target: (\S+) /m.exec(stdout)?.[1];
    return target === program.target
      ? null
      : TestBuilder.ofAll(program, `cnx transpiled it for ${target}`);
  }

  /**
   * The files that cnx wrote outside the program's folder. It writes a file
   * that is not below the folder of the entry beside that file's source,
   * whatever the output folder is, and no run may leave a file under `tests/`.
   * It names each as it is seen from its working folder.
   */
  private strays(program: IProgram, stdout: string): string[] {
    const listed = /^Generated \d+ output files?:\n((?: {2}.+\n?)*)/m.exec(
      stdout,
    );
    return (listed?.[1] ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "")
      .map((line) => resolve(this.place.root, line))
      .filter((file) => !file.startsWith(program.output + sep));
  }

  /** What is generated for a file is what is expected, on every target. */
  private compare(program: IProgram): ITestProblem[] {
    const kinds = program.mode === "cpp" ? ["cpp", "hpp"] : ["c", "h"];
    const helpers = this.sourcesIn(program).filter(
      (source) => !source.endsWith(".test.cnx") && source !== program.entry,
    );
    return [
      ...program.tests.flatMap((test) =>
        kinds.flatMap((kind) => this.compareOne(program, test.path, kind)),
      ),
      // A file that tests include has an expected file for all that cnx
      // writes for it, as a test has
      ...helpers.flatMap((helper) =>
        kinds
          .filter(
            (kind) =>
              existsSync(
                Programs.writtenFor(this.place, program, helper, kind),
              ) || existsSync(TestList.expected(helper, kind)),
          )
          .flatMap((kind) => this.compareOne(program, helper, kind)),
      ),
    ];
  }

  private compareOne(
    program: IProgram,
    source: string,
    kind: string,
  ): ITestProblem[] {
    const written = TestBuilder.read(
      Programs.writtenFor(this.place, program, source, kind),
    );
    const file = TestList.expected(source, kind);
    // The first program that has it writes it, and the others are held to that
    if (this.isUpdate && written !== null && !this.compared.has(file)) {
      writeFileSync(file, written);
    }
    this.compared.add(file);
    if (written === TestBuilder.read(file)) return [];
    const message = TestBuilder.difference(written, file, kind);
    return [{ path: source, message }];
  }

  private static difference(
    written: string | null,
    file: string,
    kind: string,
  ): string {
    if (written === null) {
      return `cnx wrote no .${kind}, but there is a ${basename(file)}`;
    }
    return existsSync(file)
      ? `the .${kind} is not what ${basename(file)} says`
      : `cnx wrote a .${kind}, but there is no ${basename(file)}`;
  }

  /** Every generated file, and what else the host's program is linked from. */
  private async compile(
    program: IProgram,
    isWarningError: boolean,
  ): Promise<ITestProblem[]> {
    const toolchain = this.toolchainOf(program);
    if (typeof toolchain === "string") {
      return [TestBuilder.ofAll(program, `nothing compiles it: ${toolchain}`)];
    }
    const units = readdirSync(program.output, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(`.${program.mode}`))
      .map((name) => join(program.output, name))
      .filter((unit) => this.isOfTest(program, unit));
    const marked = new Set(units.filter((unit) => this.isMarkedStrict(unit)));
    const generated = (unit: string, isStrict: boolean, why: string) =>
      this.compileOne(
        program,
        toolchain,
        unit,
        `${unit}.o`,
        this.place.sourceOf(unit),
        [
          ...GccArguments.compile(toolchain, program.mode, isStrict).filter(
            (flag) => isWarningError || flag !== "-Werror",
          ),
          ...TestBuilder.listing(unit),
        ],
        why,
      );
    const problems = await Promise.all([
      ...units.map((unit) => generated(unit, marked.has(unit), "")),
      ...this.handWritten(program).map((unit, index) =>
        this.compileOne(
          program,
          toolchain,
          unit,
          join(program.folder, `${HAND_WRITTEN}${index}.o`),
          unit,
          GccArguments.standard(program.mode),
          "",
        ),
      ),
    ]);
    // `// test-no-warnings` asks it of all that the test generates: its own
    // file, and the file of each `.cnx` that it includes. Which those are is
    // known when the test's file has compiled, so they compile once more
    const included = TestBuilder.includedBy(
      this.place.root,
      program.mode,
      units,
      marked,
    );
    const strict = await Promise.all(
      [...included].map(([unit, test]) =>
        generated(
          unit,
          true,
          ` without a warning, which \`// test-no-warnings\` in ${this.place.nameOf(this.place.sourceOf(test))} asks of what it includes`,
        ),
      ),
    );
    return [...problems, ...strict].flat();
  }

  /** Whether the `.cnx` file of a unit asks for no warning itself. */
  private isMarkedStrict(unit: string): boolean {
    const source = this.place.sourceOf(unit);
    return (
      existsSync(source) &&
      TestMarkers.has("test-no-warnings", readFileSync(source, "utf-8"))
    );
  }

  /** What has the compiler write the list of the files that a unit includes */
  private static listing(unit: string): string[] {
    return ["-MMD", "-MF", `${unit}.d`, "-MT", INCLUDER];
  }

  /**
   * The units of the files that the marked units include, at any depth, each
   * with the marked unit that it is reached from. The compiler says what a
   * unit includes (`listing`), so nothing here reads an `#include`. cnx
   * writes a file's header beside its unit, so the unit of an included header
   * is the file of that name with the unit's extension.
   *
   * A unit that did not compile has no list, and leads to nothing.
   *
   * @param root - where the compilers ran: a name that is not absolute is
   *   one from there
   */
  static includedBy(
    root: string,
    mode: TTestMode,
    units: readonly string[],
    marked: ReadonlySet<string>,
  ): Map<string, string> {
    const known = new Set(units);
    const found = new Map<string, string>();
    const reached = new Set(marked);
    const open = [...marked].map((unit) => ({ unit, from: unit }));
    for (let next = open.pop(); next !== undefined; next = open.pop()) {
      const { unit, from } = next;
      const list = TestBuilder.read(`${unit}.d`) ?? "";
      for (const name of DependencyList.namesOf(list, INCLUDER)) {
        const other = resolve(root, name).replace(/\.\w+$/, `.${mode}`);
        if (!known.has(other) || reached.has(other)) continue;
        reached.add(other);
        found.set(other, from);
        open.push({ unit: other, from });
      }
    }
    return found;
  }

  private async compileOne(
    program: IProgram,
    toolchain: IGccToolchain,
    unit: string,
    object: string,
    source: string,
    flags: readonly string[],
    /** How it has to compile, when that is more than a marker of its own asks */
    how: string,
  ): Promise<ITestProblem[]> {
    const folders = [
      ...this.place.includeFolders(program.folder, program.output, source),
      RUNNER,
      ...(Programs.isSingle(program)
        ? ProgramTarget.projectIncludeDirs(dirname(program.entry))
        : []),
    ];
    const failure = await this.pool.run(
      GccArguments.compiler(toolchain, program.mode),
      [
        ...flags,
        ...folders.flatMap((folder) => ["-I", folder]),
        "-c",
        unit,
        "-o",
        object,
      ],
      ToolProcess.TIME_LIMIT,
    );
    if (failure === null) return [];
    const message = `${basename(unit)} does not compile${how}:\n${TestBuilder.said(failure)}`;
    return [{ path: existsSync(source) ? source : null, message }];
  }

  /** What the host's program needs that no test generates */
  private handWritten(program: IProgram): string[] {
    const executed = program.tests.filter((test) => test.isExecuted);
    if (program.target !== TargetMatrix.HOST || executed.length === 0) {
      return [];
    }
    const links = new Set(executed.flatMap((test) => test.links));
    if (!Programs.hasGlobalMain(program)) return [...links];
    const main = join(program.folder, `main.${program.mode}`);
    writeFileSync(main, Programs.mainOf(program));
    return [...links, main, join(RUNNER, "report.c")];
  }

  /** The file that includes all tests is no test, and has their C headers. */
  private isOfTest(program: IProgram, unit: string): boolean {
    return (
      Programs.isSingle(program) || this.place.sourceOf(unit) !== program.entry
    );
  }

  /**
   * What is generated goes in a library, from which the linker takes only what
   * the program calls: a test that is not run may name a C function that is
   * defined nowhere. The hand-written files are not in it, because the linker
   * would silently take the first of two functions with one name.
   */
  private async link(
    program: IProgram,
    file: string,
  ): Promise<IExecFailure | null> {
    const objects = readdirSync(program.folder, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".o"));
    const isHandWritten = (name: string) => name.startsWith(HAND_WRITTEN);
    const list = join(program.folder, "objects.txt");
    writeFileSync(
      list,
      objects
        .filter((name) => !isHandWritten(name))
        .map((name) => `"${join(program.folder, name)}"\n`)
        .join(""),
    );
    const library = join(program.folder, "generated.a");
    return (
      (await this.pool.run(
        "ar",
        ["qcs", library, `@${list}`],
        ToolProcess.TIME_LIMIT,
      )) ??
      (await this.pool.run(
        program.mode === "cpp" ? "g++" : "gcc",
        [
          ...objects
            .filter(isHandWritten)
            .map((name) => join(program.folder, name)),
          library,
          "-o",
          file,
        ],
        ToolProcess.TIME_LIMIT,
      ))
    );
  }

  /** Run the host's program once. */
  private async execute(program: IProgram): Promise<ITestProblem[]> {
    const file = join(program.folder, "program");
    const failure = await this.link(program, file);
    if (failure !== null) {
      const said = TestBuilder.said(failure);
      return [TestBuilder.ofAll(program, `it does not link:\n${said}`)];
    }
    const run = FixtureProgram.run(file, this.pool.launch);
    if (!Programs.hasGlobalMain(program)) {
      const { path } = program.tests[0];
      this.printed.set(program.name, new Map([[path, run.stdout]]));
      return run.failure === null ? [] : [{ path, message: run.failure }];
    }
    const executed = program.tests.filter((test) => test.isExecuted);
    const parts = run.stdout.split(RESULT);
    this.printed.set(
      program.name,
      new Map(executed.map((test, index) => [test.path, parts[2 * index]])),
    );
    return TestBuilder.judge(executed, run.stdout, run.failure);
  }

  /** What the program reported: one result for each test, in their order. */
  static judge(
    tests: readonly ITest[],
    output: string,
    failure: string | null,
  ): ITestProblem[] {
    const results = output.split(RESULT).filter((_, index) => index % 2 === 1);
    const problems: ITestProblem[] = tests
      .slice(0, results.length)
      .flatMap((test, index) =>
        results[index] === "0"
          ? []
          : [{ path: test.path, message: `returned ${results[index]}` }],
      );
    const how = failure ?? "exited 0";
    if (results.length < tests.length) {
      const left = tests.length - results.length - 1;
      problems.push({
        path: tests[results.length].path,
        message: `ended the program: ${how}. ${left} tests after it did not run`,
      });
    } else if (results.length > tests.length || failure !== null) {
      problems.push({
        path: null,
        message: `the program reported ${results.length} results for ${tests.length} tests, and ended: ${how}`,
      });
    }
    return problems;
  }

  /** The compiler for an inline description is one with the same facts. */
  private toolchainOf(program: IProgram): IGccToolchain | string {
    if (!Programs.isSingle(program)) {
      return this.matrix.toolchainFor(program.target);
    }
    const compiler = ProgramTarget.compilerOf(
      program.entry,
      CnxLaunch.givenTarget(program),
      this.matrix.catalog,
      this.place.sharedInclude,
    );
    return typeof compiler === "string" ? compiler : compiler.toolchain;
  }

  /** The `.cnx` files that something was generated from. */
  private sourcesIn(program: IProgram): string[] {
    const units = readdirSync(program.output, { recursive: true })
      .map(String)
      .filter((name) => /\.(?:c|h|cpp|hpp)$/.test(name))
      .map((name) => this.place.sourceOf(join(program.output, name)));
    return [...new Set(units)].filter((source) => existsSync(source));
  }

  /** A problem of the one test, or of no test in particular. */
  private static ofAll(program: IProgram, message: string): ITestProblem {
    const path = Programs.isSingle(program) ? program.entry : null;
    return { path, message };
  }

  private static read(path: string): string | null {
    return existsSync(path) ? readFileSync(path, "utf-8") : null;
  }

  private static said(failure: IExecFailure): string {
    return failure.stderr?.trimEnd() || failure.message;
  }
}

export default TestBuilder;
