#ifndef METERS_H
#define METERS_H

#include <stdint.h>

typedef uint32_t (*meter_combine_t)(uint32_t first, uint32_t second);
typedef uint32_t (*meter_read_t)(void);

typedef struct {
  meter_combine_t combine;
  uint32_t (*read)(void);
} meter_ops_t;

/* A vendor's spelling of `(void)` */
typedef void VOID;

static inline uint32_t meter_read(void) { return 3; }
static inline uint32_t meter_id(VOID) { return 4; }
static inline uint32_t meter_sum(uint32_t first, uint32_t second) {
  return first + second;
}

/* It takes a number; the list after its parentheses is that of the function
   it returns a pointer to */
static inline uint32_t (*meter_combiner(uint32_t number))(uint32_t first,
                                                          uint32_t second) {
  (void)number;
  return meter_sum;
}

/* At least one: the others fill the `...` */
static inline uint32_t meter_log(uint32_t level, ...) { return level; }

static const meter_ops_t meter_ops = {meter_sum, meter_read};
static uint32_t (*const meter_hook)(uint32_t first,
                                    uint32_t second) = meter_sum;

#endif
