#ifndef POINTEE_NAMES_CPP_HPP
#define POINTEE_NAMES_CPP_HPP

#include <stdint.h>

class Marker {
  public:
    int unused;
};

/* The tag and the typedef are two names of one struct */
typedef struct gauge_s {
    uint32_t level;
} gauge_t;

/* Only `device_t` names this struct. The others are a pointer to it, an array
   of it, and one more name. */
typedef struct {
    const char *name;
    uint32_t id;
} *device_ref_t, device_t, device_trio_t[3], device_alias_t;

static inline uint32_t gauge_level(const gauge_t *gauge) {
    return gauge->level;
}
static inline uint32_t device_id(const device_t *device) { return device->id; }

static inline device_ref_t first_device(void) {
    static device_t devices[2] = {{"left", 7}, {"right", 8}};
    return devices;
}

#endif
