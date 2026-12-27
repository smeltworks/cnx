/**
 * ADR-030: an opaque handle -- `struct Dev` is declared and never defined
 * here, so `Dev` is an incomplete type that C can only hold through a pointer.
 */
#ifndef OPAQUE_POSITIONS_DEV_H
#define OPAQUE_POSITIONS_DEV_H

#include <stdint.h>

typedef struct Dev Dev;

Dev* device_create(void);
void device_poke(Dev* d);
int32_t device_pokes(Dev* d);
/* Reads a handle and writes nothing through it, for `read-only-array-param`. */
int32_t dev_peek(const Dev* d);

/* A C callback registry over an ARRAY of handles, for `callback-compatible-array`. */
typedef void (*dev_pair_cb_t)(Dev* pair[2]);
void dev_pair_register(dev_pair_cb_t cb);
void dev_pair_invoke(Dev* pair[2]);

#endif /* OPAQUE_POSITIONS_DEV_H */
