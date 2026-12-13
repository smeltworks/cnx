#ifndef BOUNDED_PARAMETER_ENTRY_CB_H
#define BOUNDED_PARAMETER_ENTRY_CB_H

#include <stdint.h>

/* A C callback typedef that takes its value by pointer, so a cnx function
   matching it receives a pointer (Issue #895) */
typedef uint32_t (*scale_cb_t)(const uint32_t* v);

static inline void set_scale(scale_cb_t cb) {
    (void)cb;
}

#endif
