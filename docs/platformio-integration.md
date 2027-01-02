# PlatformIO Integration

cnx integrates seamlessly with PlatformIO embedded projects. The transpiler automatically converts `.cnx` files to `.c`, `.h`, and `.cpp` as needed before each build.

## Quick Setup

From your PlatformIO project root:

```bash
cnx --pio-install
```

This command:

- Creates `cnx_build.py` (pre-build transpilation script, which runs `cnx`)
- Modifies `platformio.ini` to add `extra_scripts = pre:cnx_build.py`
- Creates/updates `cnx.config.json` (adds `.pio/libdeps` to `include`, sets `headerOut: include`)

## Project Configuration (`cnx.config.json`)

cnx reads `cnx.config.json` (or `.cnx.json` / `.cnxrc`) from the project
root: the nearest directory, from the entry file up, that holds a config,
`platformio.ini`, `.git` or `package.json`. A PlatformIO project is therefore
its own root, and a config in a directory above it is never read.

`--pio-install` writes a working default; the fields you'll touch most:

| Field             | Purpose                                                                                                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `include`         | Extra directories searched for C/C++ headers. **Must cover every C/C++ header you `#include`** (e.g. `.pio/libdeps` for PlatformIO libraries, `include/`). Also how cnx sees that a header is C++ (below). |
| `headerOut`       | Directory for generated headers (e.g. `include`).                                                                                                                                                          |
| `target`          | The program's target when its source names none (ADR-049), e.g. `teensy41`. A PlatformIO board can name it instead (below).                                                                                |
| `debugMode`       | Generate panic-on-overflow helpers.                                                                                                                                                                        |
| `noCache`         | Disable the `.cnx/` symbol cache.                                                                                                                                                                          |
| `cppRequired`     | `true` emits C++ (`.cpp`/`.hpp`) regardless; `false` requires C. Unset, the mode is detected from the headers your sources reach — see below.                                                              |
| `compileCommands` | The build's `compile_commands.json` when it is not at the project root, e.g. `build/compile_commands.json` (ADR-010). A named one that is not there is E0973.                                              |

Relative paths in `cnx.config.json` resolve against the directory holding the
config file. Paths passed as CLI flags (`-o`, `--header-out`, `--include`)
resolve against the current working directory. So `"headerOut": "include"` names
the same directory whether you run `cnx` from the project root or from `src/`,
while `--header-out include` follows your shell.

A symbolic link in the project that leads outside it stops cnx from writing
through it (E0984): the repository named that path, not you. A directory you
name with `-o` or `--header-out` may be a link of your own.

### A library written in cnx

When your project includes a cnx file of another project, such as a library,
cnx generates that file too, for your target. It writes it where the library's
own run writes it: the `output` and `headerOut` of the library's config, under
the library's include guard. Your `headerOut` does not move it. So the library
has one set of generated files, and they are for the target compiled last: run
cnx in the library to get its own target back. Which project a file is in goes
by where the file really is, so a link to the library is the library.

- Put the library's header directory on the compiler's search path, as a
  PlatformIO `lib_deps` entry does. A quoted `#include "../lib/src/Lib.cnx"`
  needs nothing: the generated include names the header where it is.
- Outside your project, cnx replaces only a file that cnx generated. Any other
  file at that path stops the run (E0985), and no generated file is written. A file an
  older cnx generated is replaced by a run of cnx in the library. A directory
  outside your project that your own config names is outside too. One you type
  on the command line (`-o`, `--header-out`) is yours.
- A library's config that names a directory outside the library, by a path or
  through a symbolic link, stops your run (E0986).
- `--clean` deletes what the run of the same command line writes, the
  library's generated files among them, and only a file that cnx generated. A
  file of your own at one of those paths is left.

A cnx file in no project is placed by the run that includes it: its `.c` beside
it, and its header in your `headerOut`, or beside it when you name none.

Which path a generated `#include` spells, and which directories your build
passes to the C compiler for it, is in
[What a generated include names](implementation/generated-include-paths.md).

Example (Teensy + a C++ library such as FlexCAN_T4):

```json
{
  "target": "teensy41",
  "include": ["include/", ".pio/libdeps/"],
  "headerOut": "include",
  "noCache": true
}
```

## The Target

Every program has exactly one target (ADR-049). In a PlatformIO project you
usually need not name it: when no `#pragma target` and no `--target` (or config
`target`) says otherwise, the board of the environment being built names it.

- `cnx_build.py` passes the environment PlatformIO is building
  (`--pio-env $PIOENV`), so `pio run -e uno` builds for `uno`'s board.
- Run by hand, `cnx` uses `default_envs`, else every environment, and those
  must agree (E0511 if they do not). As in PlatformIO, the build machine's
  `PLATFORMIO_DEFAULT_ENVS`, when it is set, is appended to `default_envs`. A
  diagnostic about an environment only that variable named says so, rather
  than blaming `platformio.ini`.
- A board names a target when the catalog has that name (`teensy41`), or when its
  platform is `atmelavr` (target `avr`) or `native` (target `host`). Any other
  board is E0510 — name the target with `#pragma target <name>` or `target` in
  `cnx.config.json`. `cnx --help` lists the known targets.

The run prints the target it used and where it came from, e.g.
`Target: teensy41 (platformio)`, and `pio run` shows that line.

**Upgrading:** re-run `cnx --pio-install` after upgrading cnx. It rewrites
`cnx_build.py`. A script written before the target was required passes no
`--pio-env`, so in a project whose environments name different targets and that
sets no `default_envs`, every build fails with E0511.

## C vs C++ Output

cnx emits **C** (`.c` + `.h`) unless a header your sources reach is C++: a
`.hpp`, or a `.h` whose preprocessed text holds templates, classes, namespaces or
access specifiers (`FlexCAN_T4.h`, Arduino classes). Then it emits **C++**
(`.cpp` + `.hpp`). Set `cppRequired: true` in `cnx.config.json` (or pass `--cpp`)
to emit C++ regardless, or `cppRequired: false` (or `--no-cpp`) to require C.

A run that requires C and `#include`s a C++ header **fails with E0507**, at the
include that reached it:

```
Error: src/main.cnx:3:0 error[E0507]: C++ syntax in 'lib/FlexCAN_T4/FlexCAN_T4.h', reached through this include, but this run asks for C
       help: 'cppRequired: false' (or --no-cpp) asks for C. Remove it so the mode is detected from the headers, or pass --cpp to compile as C++.
```

> cnx can only judge a header it can find. If `Arduino.h` is not on an `include`
> path, an unset mode stays C, and your C++ calls fail at the _compiler_ instead,
> with an error that points at generated code. Set `cppRequired: true` in a C++
> project so the mode does not depend on the search path.

Your `include` paths still matter for everything else — symbol resolution, macro
expansion, type checking — so keep C/C++ headers reachable (this is why
`--pio-install` adds `.pio/libdeps`).

## Usage

1. **Create `.cnx` files in your `src/` directory** (alongside existing `.c`/`.cpp` files)

```bash
src/
├── main.cpp              # Existing C++ code
├── ConfigStorage.cnx     # New cnx code
└── SensorProcessor.cnx   # New cnx code
```

2. **Build as usual** — transpilation happens automatically:

```bash
pio run
```

Output:

```
Transpiling from main.cnx...
  Target: teensy41 (platformio)
  ✓ Transpilation complete
Building...
```

If `cnx` is not on the PATH PlatformIO builds with, the build stops with
`✗ cnx not found on PATH: npm i -g <package>`.

3. **Commit both `.cnx` and generated `.c|.cpp|.h` files** to version control

## Why Commit Generated Files?

Generated `.c|.cpp|.h` files are **reviewable artifacts** in pull requests:

```diff
+ // ConfigStorage.cnx
+ u8 validate_config() {
+     counter +<- 1;
+ }

+ // ConfigStorage.c (generated)
+ uint8_t validate_config(void) {
+     counter = cnx_clamp_add_u8(counter, 1);
+ }
```

**Benefits**:

- See exactly what C/CPP code the transpiler generates
- Review safety features (overflow protection, atomic operations)
- Verify transpiler behavior
- Build succeeds even if transpiler isn't available

This follows the same pattern as TypeScript committing `.js` files or Bison committing generated parsers.

## Example Project Structure

```
my-teensy-project/
├── platformio.ini           # PlatformIO config
├── cnx_build.py             # Auto-generated transpilation script
├── src/
│   ├── main.cpp             # C++ entry point
│   ├── ConfigStorage.cnx    # cnx source
│   ├── ConfigStorage.cpp    # Generated (committed)
│   ├── SensorProcessor.cnx  # cnx source
│   └── SensorProcessor.cpp  # Generated (committed)
└── include/
    └── AppConfig.h          # Shared types
```

## Uninstall

To remove the cnx integration:

```bash
cnx --pio-uninstall
```

This removes:

- the `cnx_build.py` script
- its `extra_scripts` reference from `platformio.ini`

Your `.cnx` files and generated `.c|.cpp|.h` files remain untouched.

## Manual Integration

If you prefer manual control, you can also run the transpiler explicitly:

```bash
# Transpile from entry point (includes are followed automatically)
cnx src/main.cnx

# For one environment's board, as cnx_build.py does
cnx src/main.cnx --pio-env teensy41
```
