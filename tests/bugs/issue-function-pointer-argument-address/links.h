#ifndef LINKS_H
#define LINKS_H

#include <stdint.h>

struct spot {
  uint32_t x;
};
typedef struct spot spot_t;
typedef struct dev dev_t;
struct dev {
  uint32_t speed;
};

static dev_t links_first = {4U};
static dev_t links_second = {9U};

static inline dev_t *links_open(void) { return &links_first; }

/* `struct spot` and `spot_t` are one type, and each parameter is a pointer */
static inline void links_move(struct spot *at) { at->x += 1U; }
static inline uint32_t links_read(const spot_t *at) { return at->x; }
static inline void links_count(uint32_t *total) { *total += 2U; }
static inline void links_next(dev_t **device) { *device = &links_second; }
static inline uint32_t links_speed(const dev_t *device) {
  return device->speed;
}
static inline uint32_t links_sum(const uint32_t *values) {
  return values[0] + values[1];
}
static inline uint32_t links_value(spot_t at) { return at.x; }

typedef void (*count_fn)(uint32_t *total);

typedef struct {
  void (*move)(struct spot *at);
  uint32_t (*read)(const spot_t *at);
  count_fn count;
  void (*next)(dev_t **device);
  uint32_t (*speed)(const dev_t *device);
  uint32_t (*sum)(const uint32_t *values);
  uint32_t (*value)(spot_t at);
} links_t;

static const links_t links = {links_move,  links_read, links_count, links_next,
                              links_speed, links_sum,  links_value};
static void (*links_hook)(struct spot *at) = links_move;
static void (*links_hooks[2])(uint32_t *total) = {links_count, links_count};

#endif
