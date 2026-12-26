#ifndef ISSUE_1609_SENSORS_H
#define ISSUE_1609_SENSORS_H

#include <stdint.h>

/* Nothing names these structs: each typedef is an array of one */
typedef struct {
    uint8_t level;
    uint32_t gain;
} sensors_t[3];

typedef struct {
    uint8_t data[4];
    uint8_t count;
} frames_t[2];

/* CONTROL: a typedef that names the struct itself */
typedef struct {
    uint8_t level;
    uint32_t gain;
} sensor_t;

/* What C measures, for each length to be compared with */
static inline uint32_t sensors_size(void) {
    return (uint32_t)sizeof(sensors_t);
}

static inline uint32_t sensor_size(void) {
    return (uint32_t)sizeof(sensor_t);
}

static inline uint32_t last_gain(const sensors_t sensors) {
    return sensors[2].gain;
}

#endif
