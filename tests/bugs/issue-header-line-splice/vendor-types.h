/* What vendor.h includes, by an #include that spans two lines */
#ifndef VENDOR_TYPES_H
#define VENDOR_TYPES_H

#include <stdint.h>

typedef struct {
    uint32_t width;
    uint32_t height;
} vendor_size_t;

static inline uint32_t vendor_area(vendor_size_t size) {
    return size.width * size.height;
}

#endif
