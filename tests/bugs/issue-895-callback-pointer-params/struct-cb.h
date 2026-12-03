#ifndef STRUCT_CB_H
#define STRUCT_CB_H

#include <stdint.h>

typedef struct {
    uint32_t x;
    uint32_t y;
} CPt;

typedef uint32_t (*cpt_cb_t)(const CPt* p);
typedef void (*cpt_fill_t)(CPt* p);

static inline void set_ccb(cpt_cb_t cb) {
    (void)cb;
}

static inline void set_cfill(cpt_fill_t cb) {
    (void)cb;
}

#endif
