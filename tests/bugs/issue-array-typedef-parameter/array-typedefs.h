/*
 * C functions whose parameter is typed by an array typedef, which C reads as
 * the array it names: `mac_t mac` is `uint8_t mac[4]`.
 */
#ifndef ARRAY_TYPEDEFS_H
#define ARRAY_TYPEDEFS_H

#include <stdint.h>

typedef uint8_t mac_t[4];
typedef uint8_t grid_t[2][3];
typedef const char *names_t[2];

static inline void mac_fill(mac_t mac, uint8_t value) {
  for (uint32_t i = 0u; i < 4u; i++) {
    mac[i] = value;
  }
}

static inline uint32_t mac_sum(const mac_t mac) {
  return (uint32_t)mac[0] + mac[1] + mac[2] + mac[3];
}

static inline void grid_mark(grid_t grid) { grid[1][2] = 9u; }

static inline void macs_mark(mac_t macs[2]) { macs[1][3] = 7u; }

static inline void names_swap(names_t names) {
  const char *first = names[0];
  names[0] = names[1];
  names[1] = first;
}

#endif /* ARRAY_TYPEDEFS_H */
