#ifndef STRUCT_TAG_NAME_H
#define STRUCT_TAG_NAME_H

#include <stdint.h>

/* A tag no typedef has the name of: C knows it as `struct _widget` only */
typedef struct _widget {
  uint8_t level;
  uint32_t gain;
} widget_t;

typedef struct _limit {
  uint32_t top;
} limit_t, *limit_ref;

typedef struct sensor_s {
  uint8_t level;
  uint32_t gain;
} sensors_t[3];

/* No typedef at all */
struct pair {
  uint32_t first;
  uint32_t second;
};

/* A typedef has the tag's own name, in the declaration or before it */
typedef struct same {
  uint8_t level;
  uint32_t gain;
} same;

typedef struct ahead ahead;
struct ahead {
  uint32_t gain;
};

static inline uint32_t second_of_last(const struct pair pairs[2]) {
  return pairs[1].second;
}

#endif
