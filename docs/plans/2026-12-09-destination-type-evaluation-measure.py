#!/usr/bin/env python3
"""Measurements behind docs/plans/2026-12-09-destination-type-evaluation-impl.md.

Usage:
    python3 -I docs/plans/2026-12-09-destination-type-evaluation-measure.py <checkout> <scratch>

<checkout> is a cnx checkout with node_modules installed. <scratch> is an empty
directory for the probe sources, the generated C and the binaries.

Each probe is its own program, so one diagnostic cannot hide another row. A probe
is transpiled with `--target host`. A probe that names a C call is then compiled
with a small harness and run, and the value it prints is reported. Every other
probe reports the diagnostic code and message, or "accepted" and the line of
generated C that it names. A probe can call the C functions in CALLEES: each
probe's directory gets a header declaring them, and each harness defines them to
print the value they receive.

Run it on the commit a claim is about. The plan's table names the commit it came
from; re-running here is how a reader checks the table instead of trusting it.
"""

import os
import re
import subprocess
import sys

# C functions a probe can call, to measure what a C parameter receives:
# name, parameter type, printf arguments.
CALLEES = [
    ("takeSize", "size_t", '"%zu", v'),
    ("takeFast", "uint_fast16_t", '"%u", (unsigned)v'),
]
CALLEE_HEADER = "c_callees.h"

PROBES = [
    # name, cnx source, generated-C marker, C prototype, C call printing the value
    ("init_add_u8_to_u16",
     "u16 p(u8 a) {\n    u16 wide <- a + a;\n    return wide;\n}",
     "wide =", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("init_mul_u8_to_u32",
     "u32 p(u8 a) {\n    u32 big <- a * a;\n    return big;\n}",
     "big =", "uint32_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("literal_first_u16",
     "u16 p(u8 a) {\n    u16 r <- 300 + a;\n    return r;\n}",
     "r =", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(1));'),
    ("literal_last_u16",
     "u16 p(u8 a) {\n    u16 r <- a + 300;\n    return r;\n}",
     "r =", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(1));'),
    ("literal_u8_destination",
     "u8 p(u8 a) {\n    u8 r <- 300 + a;\n    return r;\n}", "r =", None, None),
    ("range8_plus_i8",
     "i8 p(u32 b, i8 sa) {\n    i8 sr <- b[0, 8] + sa;\n    return sr;\n}", "sr =", None, None),
    ("range16_into_u8",
     "u8 p(u32 b) {\n    u8 r <- b[0, 16];\n    return r;\n}", "r =", None, None),
    ("range16_plus_a_into_u8",
     "u8 p(u32 b, u8 a) {\n    u8 r <- b[0, 16] + a;\n    return r;\n}", "r =", None, None),
    ("range8_plus_range8_u8",
     "u8 p(u32 b) {\n    u8 r <- b[0, 8] + b[8, 8];\n    return r;\n}",
     "r =", "uint8_t p(uint32_t b)", 'printf("%u", (unsigned)p(0xFFFFu));'),
    ("range32_times_f32",
     "f32 p(u32 b, f32 k) {\n    f32 fr <- b[0, 32] * k;\n    return fr;\n}",
     "fr =", "float p(uint32_t b, float k)", 'printf("%.9g", (double)p(0x40200000u, 2.5f));'),
    ("cast_u16_of_sum",
     "u16 p(u8 a) {\n    u16 w <- (u16)(a + a);\n    return w;\n}",
     "w =", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("cast_f32_of_integer_sum",
     "f32 p(u32 i, u32 j) {\n    f32 x <- (f32)(i + j);\n    return x;\n}", "x =", None, None),
    ("u32_range8_plus_i32",
     "u32 p(u32 a, i32 s) {\n    u32 r3 <- a[0, 8] + s;\n    return r3;\n}",
     "r3 =", "uint32_t p(uint32_t a, int32_t s)", 'printf("%u", (unsigned)p(3, -2));'),
    ("range8_times_f32",
     "f32 p(u32 a, f32 k) {\n    f32 r <- a[0, 8] * k;\n    return r;\n}", "r =", None, None),
    ("i32_plus_range32",
     "i32 p(i32 s, u32 a) {\n    i32 t <- s + a[0, 32];\n    return t;\n}",
     "int32_t t =", "int32_t p(int32_t s, uint32_t a)", 'printf("%d", (int)p(-2, 0xFFFFFFFFu));'),
    ("u32_plus_range32",
     "u32 p(u32 a, u32 b) {\n    u32 c <- a + b[0, 32];\n    return c;\n}", "c =", None, None),
    ("slice_from_u32",
     "u8 p(u32 magic) {\n    mut u8[4] buf;\n    buf[0, 2] <- magic;\n    return buf[1];\n}",
     "buf[1] =", "uint8_t p(uint32_t magic)", 'printf("0x%X", (unsigned)p(0x11223344u));'),
    ("slice_from_literal",
     "u8 p() {\n    mut u8[4] buf;\n    buf[0, 2] <- 0x11223344;\n    return buf[1];\n}",
     "buf", None, None),
    ("i8_multiply_to_i16",
     "i16 p(i8 s) {\n    i16 r <- s * s;\n    return r;\n}",
     "r =", "int16_t p(int8_t s)", 'printf("%d", (int)p(-100));'),
    ("u32_multiply_to_u64",
     "u64 p(u32 x) {\n    u64 r <- x * x;\n    return r;\n}",
     "r =", "uint64_t p(uint32_t x)", 'printf("%llu", (unsigned long long)p(0x10000u));'),
    ("complement_to_u16",
     "u16 p(u8 a) {\n    u16 r <- ~a;\n    return r;\n}",
     "r =", "uint16_t p(uint8_t a)", 'printf("0x%X", (unsigned)p(0xC8));'),
    ("shift_to_u16",
     "u16 p(u8 a) {\n    u16 r <- a << 8;\n    return r;\n}", "r =", None, None),
    ("compare_sum_greater_than_u16",
     "bool p(u8 a, u16 w) {\n    bool more <- a + a > w;\n    return more;\n}",
     "more =", "bool p(uint8_t a, uint16_t w)", 'printf("%d", (int)p(200, 300));'),
    ("compare_greater_than_300",
     "bool p(u8 a) {\n    bool r <- a > 300;\n    return r;\n}", "r =", None, None),
    ("integer_to_f32_alone",
     "f32 p(u32 i) {\n    f32 r <- i;\n    return r;\n}", "r =", None, None),
    ("integer_sum_to_f32",
     "f32 p(u32 i, u32 j) {\n    f32 r <- i + j;\n    return r;\n}", "r =", None, None),
    ("cast_u8_of_u32_sum",
     "u8 p(u32 w) {\n    u8 r <- (u8)(w + w);\n    return r;\n}",
     "r =", "uint8_t p(uint32_t w)", 'printf("%u", (unsigned)p(3));'),
    ("cast_u8_of_u32_alone",
     "u8 p(u32 w) {\n    u8 r <- (u8)w;\n    return r;\n}", "r =", None, None),
    ("cast_u8_of_u16_plus_literal",
     "u8 p(u16 w) {\n    u8 r <- (u8)(w + 1);\n    return r;\n}", "r =", None, None),
    ("cast_f32_of_range8",
     "f32 p(u32 b, f32 k) {\n    f32 r <- (f32)b[0, 8] * k;\n    return r;\n}",
     "r =", "float p(uint32_t b, float k)", 'printf("%.9g", (double)p(0x40u, 2.5f));'),
    ("bit_range_write_multiply",
     "u32 p(u8 a) {\n    mut u32 reg <- 0;\n    reg[0, 12] <- a * a;\n    return reg;\n}",
     "reg = (", "uint32_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("bit_range_write_wider_variable",
     "u32 p(u8 a) {\n    mut u32 reg <- 0;\n    reg[0, 4] <- a;\n    return reg;\n}",
     "reg = (", "uint32_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("bit_range_write_wider_literal",
     "u32 p() {\n    mut u32 reg <- 0;\n    reg[0, 4] <- 0xFF;\n    return reg;\n}",
     "reg = (", "uint32_t p(void)", 'printf("0x%X", (unsigned)p());'),
    ("bit_range_write_fitting_literal",
     "u32 p() {\n    mut u32 reg <- 0;\n    reg[0, 4] <- 0xF;\n    return reg;\n}",
     "reg = (", None, None),
    ("bit_range_write_signed",
     "u32 p(i8 a) {\n    mut u32 reg <- 0;\n    reg[0, 12] <- a;\n    return reg;\n}",
     "reg = (", "uint32_t p(int8_t a)", 'printf("0x%X", (unsigned)p(-3));'),
    ("bitmap_field_wider_variable",
     "bitmap8 Control {\n    Mode[3],\n    Rest[5],\n}\n\nControl p(u8 a) {\n    mut Control c <- 0;\n"
     "    c.Mode <- a;\n    return c;\n}", "Mode", None, None),
    ("bitmap_field_wider_literal",
     "bitmap8 Control {\n    Mode[3],\n    Rest[5],\n}\n\nControl p() {\n    mut Control c <- 0;\n"
     "    c.Mode <- 0xFF;\n    return c;\n}", "Mode", None, None),
    ("position_compound",
     "u16 p(u8 a) {\n    mut u16 w <- 0;\n    w +<- a + a;\n    return w;\n}",
     "w = cnx", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("position_argument",
     "u16 identity(u16 v) {\n    return v;\n}\n\nu16 p(u8 a) {\n    u16 r <- identity(a + a);\n    return r;\n}",
     "identity(cnx", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("position_return",
     "u16 p(u8 a) {\n    return a + a;\n}",
     "return cnx", "uint16_t p(uint8_t a)", 'printf("%u", (unsigned)p(200));'),
    ("position_ternary_arm",
     "u16 p(u8 a, bool f) {\n    u16 r <- (f = true) ? a + a : 0;\n    return r;\n}",
     "r =", "uint16_t p(uint8_t a, bool f)", 'printf("%u", (unsigned)p(200, true));'),
    ("control_u8_plus_u16",
     "u16 p(u8 a, u16 w) {\n    u16 r <- a + w;\n    return r;\n}",
     "r =", "uint16_t p(uint8_t a, uint16_t w)", 'printf("%u", (unsigned)p(200, 200));'),
    ("constant_read_only_sum",
     "u8 A <- 200;\n\nu16 p() {\n    u16 w <- A + A;\n    return w;\n}", "w =", None, None),
    ("wrap_u8_difference_to_u16",
     "mut wrap u8 c <- 200;\nmut wrap u8 d <- 201;\n\nu16 p() {\n    u16 r <- c - d;\n    return r;\n}",
     "r =", "uint16_t p(void)", 'printf("%u", (unsigned)p());'),
    ("wrap_u8_sum_to_u16",
     "mut wrap u8 c <- 200;\nmut wrap u8 d <- 201;\n\nu16 p() {\n    u16 r <- c + d;\n    return r;\n}",
     "r =", "uint16_t p(void)", 'printf("%u", (unsigned)p());'),
    ("clamp_cast_of_wrap_difference",
     "mut wrap u8 c <- 200;\nmut wrap u8 d <- 201;\n\nu16 p() {\n    u16 r <- (clamp u16)(c - d);\n    return r;\n}",
     "r =", "uint16_t p(void)", 'printf("%u", (unsigned)p());'),
    ("mixed_u32_plus_i32_into_u32",
     "u32 p(u32 a, i32 s) {\n    u32 r <- a + s;\n    return r;\n}", "r =", None, None),
    ("i8_sum_into_u16",
     "u16 p(i8 s) {\n    u16 r <- s + s;\n    return r;\n}", "r =", None, None),
    ("i8_alone_into_u16",
     "u16 p(i8 s) {\n    u16 r <- s;\n    return r;\n}", "r =", None, None),
    ("order_signed_first_into_i32",
     "i32 p(i32 s, u32 b) {\n    i32 r <- s + b[0, 16];\n    return r;\n}", "r =", None, None),
    ("order_range_first_into_i32",
     "i32 p(i32 s, u32 b) {\n    i32 r <- b[0, 16] + s;\n    return r;\n}", "r =", None, None),
    ("order_signed_first_into_u32",
     "u32 p(i32 s, u32 b) {\n    u32 r <- s + b[0, 16];\n    return r;\n}", "r =", None, None),
    ("order_range_first_into_u32",
     "u32 p(i32 s, u32 b) {\n    u32 r <- b[0, 16] + s;\n    return r;\n}",
     "r =", "uint32_t p(int32_t s, uint32_t b)", 'printf("%u", (unsigned)p(-2, 1u));'),
    ("c_parameter_size_t",
     '#include "' + CALLEE_HEADER + '"\n\nvoid p(u8 a) {\n    takeSize(a + a);\n}',
     "takeSize(", "void p(uint8_t a)", "p(200);"),
    ("c_parameter_uint_fast16_t",
     '#include "' + CALLEE_HEADER + '"\n\nvoid p(u8 a) {\n    takeFast(a + a);\n}',
     "takeFast(", "void p(uint8_t a)", "p(200);"),
]

HARNESS = (
    "#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n"
    "{prototype};\n{callees}int main(void) {{ {call} return 0; }}\n"
)


def callee_header():
    return "#include <stddef.h>\n#include <stdint.h>\n" + "".join(
        "void {}({} v);\n".format(name, c_type) for name, c_type, _ in CALLEES)


def callee_definitions():
    return "".join(
        "void {}({} v) {{ printf({}); }}\n".format(name, c_type, arguments)
        for name, c_type, arguments in CALLEES)


def marked_line(c_text, marker):
    for line in c_text.splitlines():
        if marker in line and "static inline" not in line:
            return line.strip()
    return ""


def measure(checkout, scratch, probe):
    name, source, marker, prototype, call = probe
    cnx_file = os.path.join(scratch, name + ".cnx")
    c_file = os.path.join(scratch, name + ".c")
    with open(cnx_file, "w") as handle:
        handle.write(source + "\n")
    with open(os.path.join(scratch, CALLEE_HEADER), "w") as handle:
        handle.write(callee_header())
    transpile = subprocess.run(
        ["npx", "tsx", "src/cli/index.ts", cnx_file, "--target", "host", "-o", c_file],
        cwd=checkout, capture_output=True, text=True, timeout=300,
    )
    output = transpile.stdout + transpile.stderr
    if transpile.returncode != 0 or not os.path.exists(c_file):
        found = re.search(r"error\[(E\d+)\]: ([^\n]*)", output)
        return "error", (found.group(1) + " " + found.group(2)) if found else output.strip()[-200:]
    with open(c_file) as handle:
        emitted = marked_line(handle.read(), marker)
    if call is None:
        return "accepted", emitted
    harness = os.path.join(scratch, name + "_harness.c")
    with open(harness, "w") as handle:
        handle.write(HARNESS.format(prototype=prototype, callees=callee_definitions(), call=call))
    binary = os.path.join(scratch, name + ".bin")
    build = subprocess.run(["gcc", "-std=c99", "-w", "-o", binary, c_file, harness],
                           capture_output=True, text=True)
    if build.returncode != 0:
        return "gcc failed", build.stderr.strip()[-200:]
    run = subprocess.run([binary], capture_output=True, text=True)
    return "value " + run.stdout.strip(), emitted


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    # Absolute, because the transpiler runs with the checkout as its directory
    checkout, scratch = sys.argv[1], os.path.abspath(sys.argv[2])
    os.makedirs(scratch, exist_ok=True)
    head = subprocess.run(["git", "-C", checkout, "rev-parse", "--short=9", "HEAD"],
                          capture_output=True, text=True).stdout.strip()
    print("commit " + head)
    for probe in PROBES:
        outcome, detail = measure(checkout, scratch, probe)
        print(" | ".join((probe[0], outcome, detail)))


if __name__ == "__main__":
    main()
