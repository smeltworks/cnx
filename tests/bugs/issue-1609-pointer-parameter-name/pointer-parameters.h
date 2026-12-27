#ifndef POINTER_PARAMETERS_H
#define POINTER_PARAMETERS_H

#include <stdint.h>

typedef struct area {
    uint32_t width;
} area_t;

typedef void (*flush_callback_t)(const area_t *area);

static inline uint32_t width_of(const area_t *area) {
    return area->width;
}

static inline void flush(flush_callback_t handler) {
    area_t area = {640U};
    handler(&area);
}

#endif
