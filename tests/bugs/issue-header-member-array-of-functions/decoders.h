#ifndef DECODERS_H
#define DECODERS_H

#include <stdint.h>

typedef uint32_t (*decode_t)(uint32_t raw);

/* Every member but the last is an array of pointers to functions */
typedef struct {
  uint32_t (*decode[2])(uint32_t raw);
  decode_t named[2];
  uint32_t (*grid[2][3])(uint32_t raw);
  uint32_t count;
} decoder_t;

static inline uint32_t decode_twice(uint32_t raw) { return raw * 2U; }
static inline uint32_t decode_next(uint32_t raw) { return raw + 1U; }

/* Another type of function, which no slot above takes */
static inline uint32_t decode_pair(uint32_t raw, uint32_t scale) {
  return raw * scale;
}

static const decoder_t decoder_default = {
    {decode_twice, decode_next},
    {decode_next, decode_twice},
    {{decode_twice, decode_next, decode_twice},
     {decode_next, decode_twice, decode_next}},
    2U};

#endif
