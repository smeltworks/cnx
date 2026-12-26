#ifndef NUMBERS_H
#define NUMBERS_H

#include <stdint.h>

/* Each result tells a negative value from another */
typedef struct {
    uint32_t (*whole)(int64_t value);
    uint32_t (*real)(float value);
    uint32_t (*same)(uint32_t value);
} numbers_t;

static inline uint32_t numbers_whole(int64_t value) {
    return (value < 0) ? 1u : 2u;
}
static inline uint32_t numbers_real(float value) {
    return (value < 0.0f) ? 1u : 2u;
}
static inline uint32_t numbers_same(uint32_t value) { return value; }

static numbers_t numbers = {numbers_whole, numbers_real, numbers_same};

#endif
