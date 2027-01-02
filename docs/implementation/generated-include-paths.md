# What a generated include names

**Decision:** [ADR-010, "cnx File Includes"](../decisions/adr-010-c-interoperability.md#cnx-file-includes):
an `#include` of a `.cnx` file becomes an `#include` of its generated header.

This document holds what that rule leaves out: which path the generated include spells, and
which directories a build passes to the C compiler for it. It links to the ADR, and the ADR does
not link here. It was a subsection of ADR-010 until #2151.

## The rule

cnx generates both sides of the contract. In C one author writes the `#include` and places the
header, and keeps the two consistent by hand. cnx decides where the header is written, and
separately writes the include text. Only the first fact knows where the header went, so for a header under an output root the include text is derived from it and not from the spelling the author used.

- **An angle include names the header relative to the header output root the header was written
  under.** Those roots are sufficient on the C compiler's search path for such a header.
- **An angle include of a header written beside its source keeps the spelling the author wrote**,
  with the header's extension. The include directory that finds the `.cnx` file finds the header,
  so a build passes the C compiler the include directories it gives cnx.
- **A quoted include is spelled relative to the generated file that carries it**, because that is
  the directory a C compiler resolves it from. It needs no search path at all.

## Where a header is written

The header output root is `headerOut` (`--header-out`), and the output directory when none is
named.

| The cnx file is                               | Its header is written                                                                        |
| --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| in the entry's directory, or below it         | under the run's root, at its path from the entry's directory                                 |
| elsewhere in the run's project                | under `headerOut`, at its path from the project root; beside it when no `headerOut` is named |
| in another project, such as a library (#2151) | where that project's own run writes it, under that project's root                            |
| in no project                                 | in `headerOut` by its name; beside it when no `headerOut` is named                           |

So a program whose cnx files are all of one project has one root. A program that includes a
library's cnx file has the library's root as well, which a build adds as it does for the
library's C headers. A PlatformIO `lib_deps` entry does that.

## Consequences

- A bare `#include <utils.cnx>` that names a file in a subdirectory emits the subdirectory
  (`#include <Display/utils.h>`). The author writes what is convenient to write. The include path
  is not the author's to choose, because the output layout is not theirs to choose either.
- Where the header is flat, as for a file in no project, the bare name is the answer and the
  emitted include stays bare. The rule is "name where it went", never "add a prefix".
- `lib/uart.h` names the header written beside it as `"bitmaps.h"`, and `lib/uart.c` names its
  own header `"uart.h"`, whichever entry pulled `lib/uart.cnx` into the run. Spelled from the
  output root, the same file's output depended on its entry (`"lib/bitmaps.h"` from `t.cnx`,
  `"bitmaps.h"` alone), and the first form compiled only with the output root on `-I`.
- With `--header-out` a `.c` names its header across the split (`"../../include/lib/a.h"`).
- A quoted C header found beside the `.cnx` follows the same rule: written with `-o out`,
  `lib/uart.h` names `src/lib/dev.h` as `"../../src/lib/dev.h"`, once, so the output compiles
  with no `-I` wherever `-o` and `--header-out` put it. A spelling found along the search path,
  and an angle include of a C header, are unchanged.

## Where each part came from

- [#1467](https://github.com/smeltworks/cnx/issues/1467): generated C named a header cnx had
  written elsewhere. The include text has been derived from the header's path since.
- [#2272](https://github.com/smeltworks/cnx/issues/2272) and
  [#1473](https://github.com/smeltworks/cnx/issues/1473): a quoted include is spelled from the
  generated file that carries it.
- [#1746](https://github.com/smeltworks/cnx/issues/1746): the same for a quoted C header beside
  the `.cnx`.
- [#2151](https://github.com/smeltworks/cnx/issues/2151): another project's header is written
  where that project writes it, so its root is one more on the search path.
