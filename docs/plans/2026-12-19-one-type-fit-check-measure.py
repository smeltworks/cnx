#!/usr/bin/env python3
"""#1498 measurement: every value kind x every place type x every
landing position, in C and C++ mode.

For each case: transpile with the built bundle (host target), record the exit
code and every diagnostic code; when cnx accepts, compile the output with
gcc/g++ and record whether the compiler rejects it and whether -Wconversion
warns. Usage, from anywhere, after `npm run build`:
    python3 -I docs/plans/2026-12-19-one-type-fit-check-measure.py <empty-work-dir>

Writes <work-dir>/results.tsv.
"""
import concurrent.futures as cf
import os
import re
import subprocess
import sys

WORK = sys.argv[1]
CNX = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "dist", "index.js")

LIB_CNX = """u32 libFn() {
    return 9;
}
"""

C_HEADER = """#ifndef CH_H
#define CH_H
#include <stdint.h>
uint32_t cfn(void);
#endif
"""

PRELUDE = """#include "lib.cnx"
#include "ch.h"
enum E { A, B }
enum F { P, Q }
bitmap8 Bm { lo[4], hi[4] }
struct S { u32 x; }
struct T { u32 y; }
u32 helperFn() {
    return 7;
}
scope Sc {
    public u32 sf() {
        return 1;
    }
}
u8 vU8 <- 3;
u32 vU32 <- 3;
i8 vI8 <- -3;
i32 vI32 <- -3;
u64 vU64 <- 3;
f32 vF32 <- 1.5;
f64 vF64 <- 1.5;
bool vBool <- true;
E vE <- E.A;
F vF <- F.P;
Bm vBm <- 0;
S vS <- {x: 1};
T vT <- {y: 1};
string<8> vStr <- "hi";
string<16> vStr16 <- "hi";
helperFn vCb <- helperFn;
u8[4] vArr <- [1, 2, 3, 4];
u32[4] vArr32 <- [1, 2, 3, 4];
bool gc <- true;
"""

# (label, expression, type it has -- None for a literal or a spelling whose type is the question)
VALUES = [
    ("u8 var", "vU8", "u8"),
    ("u32 var", "vU32", "u32"),
    ("i8 var", "vI8", "i8"),
    ("i32 var", "vI32", "i32"),
    ("u64 var", "vU64", "u64"),
    ("f32 var", "vF32", "f32"),
    ("f64 var", "vF64", "f64"),
    ("bool var", "vBool", "bool"),
    ("enum E var", "vE", "E"),
    ("enum F var", "vF", "F"),
    ("bitmap var", "vBm", "Bm"),
    ("struct S var", "vS", "S"),
    ("struct T var", "vT", "T"),
    ("string<8> var", "vStr", "string<8>"),
    ("string<16> var", "vStr16", "string<16>"),
    ("function name", "helperFn", "helperFn"),
    ("global.function", "global.helperFn", "helperFn"),
    ("Scope.function", "Sc.sf", None),
    ("included .cnx function", "libFn", None),
    ("C header function", "cfn", None),
    ("callback var", "vCb", "helperFn"),
    ("call result u32", "helperFn()", "u32"),
    ("u8[4] var", "vArr", "u8[4]"),
    ("u32[4] var", "vArr32", "u32[4]"),
    ("int literal 5", "5", None),
    ("int literal 300", "300", None),
    ("int literal -5", "-5", None),
    ("float literal 1.5", "1.5", None),
    ("bool literal", "true", None),
    ("string literal", '"hi"', None),
    ("enum member E.A", "E.A", None),
    # A value read through a subscript, a field or parentheses: the typer's
    # chain and wrapper paths, which no spelling above reaches
    ("char literal", "'a'", None),
    ("string character", "vStr[0]", None),
    ("substring", "vStr[0, 2]", None),
    ("string literal character", '"hi"[0]', None),
    ("u8 array element", "vArr[1]", "u8"),
    ("u32 array element", "vArr32[1]", "u32"),
    ("u32 bit range", "vU32[0, 4]", None),
    ("u32 bit", "vU32[3]", None),
    ("f32 bit range", "vF32[0, 8]", None),
    ("struct field", "vS.x", "u32"),
    ("bitmap field", "vBm.lo", None),
    ("parenthesized u32", "(vU32)", "u32"),
    ("sum of u8s", "vU8 + vU8", None),
]

PLACES = [
    "u8", "u32", "i8", "i32", "u64", "f32", "f64", "bool", "E", "Bm", "S", "T",
    "string<8>", "string<16>", "helperFn", "u8[4]",
]

NUMERIC = {"u8", "u32", "i8", "i32", "u64", "f32", "f64"}


def is_array(place):
    return place.endswith("]")


def program(position, place, expr):
    decl = lambda name: f"{place} {name}"
    if position == "init":
        return f"void main() {{\n    {decl('d')} <- {expr};\n}}\n"
    if position == "fileinit":
        return f"{decl('d')} <- {expr};\n"
    if position == "scopeinit":
        return f"scope Sc2 {{\n    {decl('d')} <- {expr};\n}}\n"
    if position == "assign":
        return f"mut {decl('gD')};\nvoid main() {{\n    gD <- {expr};\n}}\n"
    if position == "compound":
        if place not in NUMERIC:
            return None
        return f"void f(mut {decl('p')}) {{\n    p +<- {expr};\n}}\n"
    if position == "fieldassign":
        return f"struct H {{ {decl('f')}; }}\nmut H gH;\nvoid main() {{\n    gH.f <- {expr};\n}}\n"
    if position == "elemassign":
        if is_array(place):
            return None
        return f"mut {place}[2] gA;\nvoid main() {{\n    gA[0] <- {expr};\n}}\n"
    if position == "return":
        if is_array(place):
            return None
        return f"{place} r() {{\n    return {expr};\n}}\n"
    if position == "arg":
        return f"void take({decl('p')}) {{\n}}\nvoid main() {{\n    take({expr});\n}}\n"
    if position == "field":
        return f"struct H {{ {decl('f')}; }}\nvoid main() {{\n    H h <- {{f: {expr}}};\n}}\n"
    if position == "element":
        if is_array(place):
            return None
        return f"void main() {{\n    {place}[1] a <- [{expr}];\n}}\n"
    if position == "ternary":
        return f"void main() {{\n    {decl('d')} <- (gc = true) ? {expr} : {expr};\n}}\n"
    if position == "cast":
        if is_array(place):
            return None
        return f"void main() {{\n    {decl('d')} <- ({place}){expr};\n}}\n"
    if position == "forinit":
        if place not in NUMERIC and place != "bool":
            return None
        return f"void main() {{\n    for (mut {decl('i')} <- {expr}; gc = false; i <- {expr}) {{\n    }}\n}}\n"
    raise ValueError(position)


POSITIONS = ["init", "fileinit", "scopeinit", "assign", "compound", "fieldassign", "elemassign",
             "return", "arg", "field", "element", "ternary", "cast", "forinit"]
MODES = ["c", "cpp"]
CODE = re.compile(r"error\[(E\d{4})\]")
COMPILE = {
    "c": ["gcc", "-std=c99", "-c", "-Werror=int-conversion", "-Werror=incompatible-pointer-types",
          "-Werror=int-to-pointer-cast", "-Werror=pointer-to-int-cast", "-Wconversion", "-Wsign-conversion"],
    "cpp": ["g++", "-std=c++17", "-c", "-Wconversion", "-Wsign-conversion"],
}


def run(case):
    idx, vlabel, expr, vtype, place, position, mode = case
    body = program(position, place, expr)
    if body is None:
        return None
    d = os.path.join(WORK, f"c{idx}")
    os.makedirs(d, exist_ok=True)
    for name, text in (("m.cnx", PRELUDE + body), ("lib.cnx", LIB_CNX), ("ch.h", C_HEADER)):
        with open(os.path.join(d, name), "w") as fh:
            fh.write(text)
    args = ["node", CNX, "m.cnx", "--target", "host"] + (["--cpp"] if mode == "cpp" else [])
    p = subprocess.run(args, capture_output=True, text=True, cwd=d)
    codes = sorted(set(CODE.findall(p.stdout + p.stderr)))
    # A transpiler crash prints no code: it is its own outcome, never "-"
    if "Internal:" in p.stdout + p.stderr:
        codes.append("INTERNAL")
    out = "m.cpp" if mode == "cpp" else "m.c"
    compiled = "-"
    lossy = "-"
    if p.returncode == 0:
        if not os.path.exists(os.path.join(d, out)):
            compiled = "NO OUTPUT"
        else:
            g = subprocess.run(COMPILE[mode] + [out, "-o", "/dev/null"], capture_output=True, text=True, cwd=d)
            if g.returncode != 0:
                first = next((l for l in g.stderr.splitlines() if "error:" in l), g.stderr.strip()[:120])
                compiled = "REJECT: " + first.split("error:", 1)[-1].strip()[:110]
            else:
                compiled = "ok"
                lossy = "warn" if "warning:" in g.stderr else "clean"
    same = "-" if vtype is None else ("same" if vtype == place else "diff")
    return "\t".join([mode, vlabel, place, position, same, str(p.returncode),
                      ",".join(codes) or "-", compiled, lossy, f"c{idx}"])


def main():
    cases = []
    i = 0
    for mode in MODES:
        for vlabel, expr, vtype in VALUES:
            for place in PLACES:
                for position in POSITIONS:
                    cases.append((i, vlabel, expr, vtype, place, position, mode))
                    i += 1
    with cf.ThreadPoolExecutor(max_workers=os.cpu_count() or 8) as ex:
        rows = [r for r in ex.map(run, cases) if r is not None]
    with open(os.path.join(WORK, "results.tsv"), "w") as fh:
        fh.write("mode\tvalue\tplace\tposition\tsame\tcnx_exit\tcodes\tcompiler\tconversion_warn\tdir\n")
        fh.write("\n".join(rows) + "\n")
    print(f"{len(rows)} cases")


if __name__ == "__main__":
    main()
