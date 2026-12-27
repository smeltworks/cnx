/*
 * Helper for issue #1178: a C function that takes a non-const pointer to a
 * cnx struct. It is declared in C, so it never appears in the cnx
 * functionParamLists the modification propagator consults -- which is exactly
 * the "unresolvable callee" state the issue is about.
 */
#ifndef C_SINK_H
#define C_SINK_H

#include <stdint.h>
/* The header that cnx generates for the language of this build. */
#ifdef __cplusplus
#include "unresolvable-c-callee.test.hpp"
#else
#include "unresolvable-c-callee.test.h"
#endif

void c_bump(Sample* s);
uint8_t c_read(const Sample* s);

#endif /* C_SINK_H */
