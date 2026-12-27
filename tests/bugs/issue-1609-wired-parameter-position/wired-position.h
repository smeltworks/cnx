/*
 * #1609: C callback types whose parameters a cnx function meets at another
 * position, or another pointer level, than its own parameter list shows.
 */
#ifndef WIRED_POSITION_H
#define WIRED_POSITION_H

#include <stdint.h>

typedef struct point {
  int32_t x;
  int32_t y;
} Point;

typedef struct dev Dev;

/* A cnx function returning a string or an array fills the first parameter */
typedef void (*label_cb_t)(char* out, const Point* where);
typedef void (*pair_cb_t)(uint32_t* out, uint32_t first);

/* The pointers in the array are const; the handles they reach are not */
typedef void (*ports_cb_t)(Dev* const* ports);
typedef void (*swap_cb_t)(Dev** ports);

/* A pointer to a function, spelled with no typedef of its own */
typedef void (*clock_cb_t)(uint32_t (*source)(void));

static inline Dev* port_at(uint32_t slot) {
  static uint32_t slots[2] = {10u, 20u};
  return (Dev*)&slots[slot];
}

static inline uint32_t port_number(const Dev* port) {
  return *(const uint32_t*)port;
}

static inline uint32_t seven(void) { return 7u; }

static inline uint32_t hear_label(label_cb_t handler) {
  char out[9] = "";
  const Point where = {3, 4};
  handler(out, &where);
  return (out[0] == 'l') ? 1u : 0u;
}

static inline uint32_t hear_pair(pair_cb_t handler) {
  uint32_t out[2] = {0u, 0u};
  handler(out, 5u);
  return out[1];
}

static inline void hear_ports(ports_cb_t handler) {
  Dev* const ports[2] = {port_at(0u), port_at(1u)};
  handler(ports);
}

static inline uint32_t hear_swap(swap_cb_t handler) {
  Dev* ports[2] = {port_at(0u), port_at(1u)};
  handler(ports);
  return port_number(ports[0]);
}

static inline void hear_clock(clock_cb_t handler) { handler(seven); }

#endif /* WIRED_POSITION_H */
