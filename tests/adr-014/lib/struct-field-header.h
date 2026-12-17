/* Helper (not a test): header structs whose fields E0963 checks, and ones
   with a member the header's text does not show, which it leaves alone */
#ifndef STRUCT_FIELD_HEADER_H
#define STRUCT_FIELD_HEADER_H

#include <stdint.h>
#include "struct-field-names.h"

/* Members a macro writes, which the header's text does not show */
#define HEADER_FIELDS int32_t id; int32_t extra
#define TRACE_FIELD uint32_t trace;

/* Two bit-fields in one declaration: the grammar reads `flag` as a type,
   and both are still fields */
typedef struct {
    int32_t a;
    uint32_t flag : 1, spare : 2;
} HeaderPoint;

/* A member with no name: `i` and `f` are members its fields do not list */
typedef struct {
    int32_t kind;
    union {
        int32_t i;
        float f;
    };
} HeaderVariant;

/* A macro that writes members as a declaration of its own */
typedef struct {
    HEADER_FIELDS;
    int32_t value;
} HeaderFramed;

/* A macro that writes a member beside another member's type */
typedef struct {
    TRACE_FIELD uint32_t count;
} HeaderTraced;

/* Members named by macros, one this header defines and one the header it
   includes does: the compiler declares `value` and `level` */
#define NAMED_VALUE value
typedef struct {
    int32_t NAMED_VALUE;
    int32_t NAMED_LEVEL;
} HeaderNamed;

#endif
