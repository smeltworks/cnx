#ifndef ANONYMOUS_NAMES_HPP
#define ANONYMOUS_NAMES_HPP
#include <stdint.h>

/* #2766 review: two variables whose struct types have no name. Both types hold
   the fields `low` and `high`, one of them through an unnamed union, so they
   are two types of two sizes. Each variable is defined here, not declared
   extern, so the fixture's one translation unit links. */
struct { uint32_t low; uint32_t high; } anonymous_plain;
struct { union { uint32_t low; uint32_t high; }; } anonymous_overlay;

#endif
