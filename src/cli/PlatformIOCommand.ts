/**
 * PlatformIOCommand
 * Setup and uninstall PlatformIO integration
 */

import { resolve } from "node:path";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";
import Write from "../cnx/WRITE/1-Write/Write";
import IFileConfig from "./types/IFileConfig";
import CONFIG_FILE_NAMES from "../cnx/types/CONFIG_FILE_NAMES";
import type IFileSystem from "../cnx/types/IFileSystem";
import type IFileToWrite from "../cnx/types/IFileToWrite";
import CaughtError from "../cnx/utils/CaughtError";
import ConfigLoader from "./ConfigLoader";
import type TConfigObject from "./types/TConfigObject";
import PlatformIOIni from "../cnx/PARSE/1-Discover/PlatformIOIni";
import type IPlatformIOIniOption from "../cnx/PARSE/1-Discover/types/IPlatformIOIniOption";
import packageJson from "../../package.json" with { type: "json" };

/** The pre-build script `--pio-install` writes. */
const BUILD_SCRIPT = "cnx_build.py";

/** The `extra_scripts` entry that runs the script `name` before a build. */
function entryOf(name: string): string {
  return `pre:${name}`;
}

/** Every `extra_scripts` option in `pioIni`, as PlatformIO reads the file. */
function extraScripts(pioIni: string): IPlatformIOIniOption[] {
  return PlatformIOIni.layout(pioIni).options.filter(
    (option) => option.key === "extra_scripts",
  );
}

/**
 * Whether `pioIni` runs the script `name`: an `extra_scripts` item is its
 * entry, read as PlatformIO reads the list. `pre:my_cnx_build.py`, a comment
 * naming the file, and a commented-out entry do not count.
 */
function hasEntry(pioIni: string, name: string): boolean {
  return extraScripts(pioIni).some((option) =>
    PlatformIOIni.list(option.value).includes(entryOf(name)),
  );
}

/** `name` in the project being configured. */
function inProject(name: string): string {
  return resolve(process.cwd(), name);
}

/**
 * The project's platformio.ini. Exits with error if not in a PlatformIO
 * project directory.
 */
function getPioIniPath(fs: IFileSystem): string {
  const pioIniPath = inProject("platformio.ini");

  if (!fs.exists(pioIniPath)) {
    console.error("Error: platformio.ini not found in current directory");
    console.error("Run this command from your PlatformIO project root");
    process.exit(1);
  }

  return pioIniPath;
}

/**
 * PlatformIO integration commands
 */
class PlatformIOCommand {
  /**
   * Setup PlatformIO integration
   * Creates cnx_build.py and modifies platformio.ini
   *
   * A config it cannot read, or that holds no config object, stops it before
   * anything is written (#2221 review): it used to write on, dropping the
   * settings or shadowing the file.
   */
  static install(fs: IFileSystem = NodeFileSystem.instance): void {
    const pioIniPath = getPioIniPath(fs);
    const scriptPath = inProject(BUILD_SCRIPT);
    const pioIni = fs.readFile(pioIniPath);
    const scripts = extraScripts(pioIni).at(0);
    if (
      scripts !== undefined &&
      !hasEntry(pioIni, BUILD_SCRIPT) &&
      PlatformIOIni.isOneLine(pioIni, scripts) === undefined
    ) {
      PlatformIOCommand.stopBeforeWriting(
        [
          `extra_scripts = ${scripts.value} in [${scripts.section}] names a value only the build machine knows, so it is not known how to add the hook`,
        ],
        `Add ${entryOf(BUILD_SCRIPT)} to it by hand, then run cnx --pio-install again.`,
      );
    }
    const config = ConfigLoader.inDirectory(process.cwd(), fs);
    // #2221 review: a config it cannot read was only a warning, so install
    // wrote on: a crash half-installed, or a cnx.config.json shadowing it
    if (config.unreadable.length > 0) {
      PlatformIOCommand.stopBeforeWriting(
        config.unreadable.map((file) => file.reason),
      );
    }
    const existing: TConfigObject =
      config.kind === "found"
        ? ConfigLoader.objectOf(config)
        : { kind: "object", config: {} };
    if (existing.kind === "invalid") {
      PlatformIOCommand.stopBeforeWriting([existing.reason]);
    }
    const configPath =
      config.kind === "found"
        ? config.path
        : resolve(process.cwd(), CONFIG_FILE_NAMES[0]);

    // Create cnx_build.py script
    // Issue #833: Run transpilation at import time (before compilation),
    // not as a pre-action on buildprog (which runs after compilation)
    const buildScript = String.raw`Import("env")
import subprocess
import sys
from pathlib import Path

def transpile_cnx():
    """Transpile from main.cnx entry point — cnx follows includes"""
    entry = Path("src/main.cnx")
    if not entry.exists():
        return

    print("Transpiling from main.cnx...")

    try:
        # ADR-049: the environment being built names the target. Without it,
        # "pio run -e X" in a project whose default_envs names Y would get Y's.
        result = subprocess.run(
            ["cnx", str(entry), "--pio-env", env["PIOENV"]],
            check=True,
            capture_output=True,
            text=True
        )
        # Warnings go to stderr, which a successful run would otherwise drop
        if result.stderr:
            print(result.stderr.rstrip())
        if result.stdout:
            lines = result.stdout.strip().split("\n")
            for line in lines:
                if line.startswith(("Compiled", "Target", "Collected", "Generated")):
                    print(f"  {line}")
        print("  ✓ Transpilation complete")
    except subprocess.CalledProcessError as e:
        print(f"  ✗ Transpilation failed")
        print(e.stderr)
        sys.exit(1)
    except FileNotFoundError:
        # Not on PATH: say what is missing, not a Python traceback (#2174)
        print("  ✗ cnx not found on PATH: npm i -g ${packageJson.name}")
        sys.exit(1)

# Run transpilation at import time (before compilation starts)
transpile_cnx()
`;

    // An already-configured platformio.ini is left as it is; the config is
    // set up either way (#2221 review: a reinstall used to return first)
    const alreadyConfigured = hasEntry(pioIni, BUILD_SCRIPT);
    const updatedConfig = PlatformIOCommand.withDefaults(existing.config);
    const within = process.cwd();
    const files: IFileToWrite[] = [
      { path: scriptPath, content: buildScript, within },
      ...(alreadyConfigured
        ? []
        : [
            {
              path: pioIniPath,
              content: PlatformIOCommand.withBuildScript(pioIni),
              within,
            },
          ]),
      ...(updatedConfig === null
        ? []
        : [
            {
              path: configPath,
              // Written with pretty formatting
              content: JSON.stringify(updatedConfig, null, 2) + "\n",
              within,
            },
          ]),
    ];
    // #2861: the port writes every file or none, so a symbolic link that
    // leads out of the project at one of them leaves no half an install
    try {
      Write.outputs(fs, files);
    } catch (err) {
      console.error(`Error: ${CaughtError.messageOf(err)}`);
      process.exit(1);
    }
    console.log(`✓ Created: ${scriptPath}`);
    console.log(
      alreadyConfigured
        ? "✓ PlatformIO already configured for cnx"
        : `✓ Modified: ${pioIniPath}`,
    );
    console.log(
      updatedConfig === null
        ? `✓ ${configPath} already has the PlatformIO defaults`
        : `✓ Updated: ${configPath}`,
    );
    if (alreadyConfigured) {
      return;
    }

    console.log("");
    console.log("✓ PlatformIO integration configured!");
    console.log("");
    console.log("Next steps:");
    console.log("  1. Create src/main.cnx as your entry point");
    console.log("  2. Use #include to pull in other .cnx files");
    console.log("  3. Run: pio run");
    console.log("");
    console.log(
      "The transpiler will follow includes from main.cnx automatically.",
    );
    console.log("Commit both .cnx and generated .c files to version control.");
  }

  /**
   * Stop before anything is written, with each reason install cannot go on
   * and what to do about it: the one way install refuses (#2221 review,
   * #2174 review).
   */
  private static stopBeforeWriting(
    reasons: readonly string[],
    remedy = "Fix it and run --pio-install again.",
  ): never {
    for (const reason of reasons) {
      console.error(`Error: ${reason}; nothing was written. ${remedy}`);
    }
    process.exit(1);
  }

  /**
   * `pioIni` with the pre-build script added to its first `extra_scripts`,
   * in the form that list is written in, else on a new `extra_scripts` line
   * opening the first `[env:*]` section. TODO(#2273): every other env builds
   * without the hook.
   */
  private static withBuildScript(pioIni: string): string {
    const entry = entryOf(BUILD_SCRIPT);
    const scripts = extraScripts(pioIni).at(0);
    if (scripts !== undefined) {
      return PlatformIOIni.withItems(pioIni, scripts, [
        ...PlatformIOIni.list(scripts.value),
        entry,
      ]);
    }
    const env = PlatformIOIni.layout(pioIni).sections.find((section) =>
      section.name.startsWith("env:"),
    );
    return env === undefined
      ? pioIni
      : PlatformIOIni.withOption(pioIni, env, "extra_scripts", entry);
  }

  /**
   * The project's config with PlatformIO-appropriate defaults, or null when
   * it has them, so a reinstall of a project already set up writes nothing
   * (#2221 review)
   * - Appends .pio/libdeps to include array
   * - Sets headerOut to "include" if not already set
   *
   * #2165: the file updated is this directory's config, under whichever name
   * it has. Writing `cnx.config.json` regardless shadowed a project's `.cnxrc`,
   * silently, since the walk takes the first name. An ancestor's config is
   * never this project's to shadow: `platformio.ini` makes this directory its
   * own root (#2261, which closed #2235).
   */
  private static withDefaults(config: IFileConfig): IFileConfig | null {
    const pioInclude = ".pio/libdeps";
    const includes = config.include ?? [];
    const hasPioInclude = includes.includes(pioInclude);
    if (hasPioInclude && config.headerOut) {
      return null;
    }
    return {
      ...config,
      // Append .pio/libdeps to include array if not already present
      include: hasPioInclude ? includes : [...includes, pioInclude],
      // Set headerOut only if not already set
      headerOut: config.headerOut || "include",
    };
  }

  /**
   * Remove PlatformIO integration
   * Deletes cnx_build.py and removes its extra_scripts entry from platformio.ini
   */
  static uninstall(fs: IFileSystem = NodeFileSystem.instance): void {
    const pioIniPath = getPioIniPath(fs);
    const scriptPath = inProject(BUILD_SCRIPT);
    const within = process.cwd();

    const hasScript = fs.exists(scriptPath);
    const pioIni = fs.readFile(pioIniPath);
    const cleaned = PlatformIOCommand.withoutBuildScript(pioIni);
    const namesScript = cleaned !== pioIni;

    // #2861: `platformio.ini` first. It is the one change the port refuses
    // at a symbolic link that leads out of the project (a link at the script
    // is itself removed), and refused second it left the script gone and
    // `platformio.ini` still naming it, so the next build failed.
    try {
      if (namesScript) Write.file(fs, pioIniPath, cleaned, within);
      if (hasScript) Write.remove(fs, scriptPath, within);
    } catch (err) {
      console.error(`Error: ${CaughtError.messageOf(err)}`);
      process.exit(1);
    }

    console.log(
      hasScript
        ? `✓ Removed: ${scriptPath}`
        : `✓ ${BUILD_SCRIPT} not found (already removed)`,
    );
    console.log(
      namesScript
        ? `✓ Modified: ${pioIniPath}`
        : "✓ platformio.ini already clean (no cnx integration found)",
    );
    const hasChanges = hasScript || namesScript;

    if (hasChanges) {
      console.log("");
      console.log("✓ PlatformIO integration removed!");
      console.log("");
      console.log("Your .cnx files remain untouched.");
      console.log("To re-enable integration: cnx --pio-install");
    } else {
      console.log("");
      console.log("No cnx integration found - nothing to remove.");
    }
  }

  /**
   * `pioIni` with no `extra_scripts` item running the script, every other item
   * left in place (#2174 review: removing the line
   * `extra_scripts = pre:cnx_build.py` left the indented scripts below it with
   * no key).
   */
  private static withoutBuildScript(pioIni: string): string {
    const entry = entryOf(BUILD_SCRIPT);
    const options = extraScripts(pioIni);
    let cleaned = pioIni;
    // Last first, so each option's line numbers still hold when it is edited
    for (let index = options.length - 1; index >= 0; index -= 1) {
      const items = PlatformIOIni.list(options[index].value);
      const kept = items.filter((item) => item !== entry);
      if (kept.length < items.length) {
        cleaned = PlatformIOIni.withItems(cleaned, options[index], kept);
      }
    }
    return cleaned === pioIni
      ? pioIni
      : // Clean up multiple consecutive blank lines
        cleaned.replaceAll(/\n\n\n+/g, "\n\n");
  }
}

export default PlatformIOCommand;
