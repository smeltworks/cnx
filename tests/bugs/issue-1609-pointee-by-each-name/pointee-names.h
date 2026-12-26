#ifndef POINTEE_NAMES_H
#define POINTEE_NAMES_H

#include <stdint.h>

typedef uint8_t byte_t;

typedef struct {
    uint32_t level;
} sensor_t;
typedef sensor_t probe_t;

typedef enum { MODE_OFF = 0, MODE_ON = 1 } mode_type_t;
typedef mode_type_t switch_t;

static inline uint32_t byte_of(const byte_t *value) { return *value; }
static inline void store_byte(byte_t *slot) { *slot = 9; }
static inline uint32_t level_of(const probe_t *probe) { return probe->level; }
static inline uint32_t second_level(const probe_t *probes) {
    return probes[1].level;
}
static inline uint32_t is_on(const switch_t *mode) {
    return (*mode == MODE_ON) ? 1U : 0U;
}

#endif
