#ifndef CONST_TYPEDEF_PARAMETER_H
#define CONST_TYPEDEF_PARAMETER_H

#include <stdint.h>

typedef const char const_char_t;
typedef const_char_t caption_char_t;
typedef const uint8_t const_byte_t;
typedef void (*say_t)(const_char_t *text);
typedef const_byte_t packet_t[3];
typedef const char line_t[4];
typedef line_t *line_ref_t;

static uint32_t total = 0U;

static inline void say(const_char_t *text) { total += (uint32_t)text[0]; }
static inline void caption(caption_char_t *text) {
  total += (uint32_t)text[1];
}
static inline uint32_t sum(const_byte_t *data, uint32_t count) {
  uint32_t added = 0U;
  for (uint32_t index = 0U; index < count; index++) {
    added += data[index];
  }
  return added;
}
static inline void hand(say_t handler) { handler("A"); }

/* An array's elements are const by their typedef, and a line's by its own */
static inline uint32_t sum_packet(packet_t data) { return sum(data, 3U); }
static inline uint32_t sum_three(const_byte_t data[3]) { return sum(data, 3U); }
static line_t kept_line = "F";
static inline line_ref_t get_line(void) { return &kept_line; }
static inline uint32_t first(line_t *line) { return (uint32_t)(*line)[0]; }

#endif
