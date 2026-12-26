#ifndef SAMPLES_H
#define SAMPLES_H

#include <stdint.h>

#define SAMPLE_PAIRS 2
typedef void VOID;

/* Every parameter list here holds a bracket, a call or a typedef of void:
   an array C writes through, a size that is computed, rows of an array and a
   function to call back */
typedef struct {
  uint32_t (*fill)(uint8_t bytes[8], uint32_t first);
  uint32_t (*sum)(const uint8_t bytes[SAMPLE_PAIRS * 4]);
  uint32_t (*rows)(const uint8_t (*rows)[4], uint32_t count);
  uint32_t (*apply)(uint32_t (*change)(uint32_t code), uint32_t code);
  uint32_t (*start)(VOID);
  uint32_t (*fills[2])(uint8_t bytes[8], uint32_t first);
  uint32_t (*applies[2])(uint32_t (*change)(uint32_t code), uint32_t code);
} samples_t;

static inline uint32_t samples_fill(uint8_t bytes[8], uint32_t first) {
  for (uint32_t i = 0U; i < 8U; i++) {
    bytes[i] = (uint8_t)(first + i);
  }
  return first;
}

static inline uint32_t samples_sum(const uint8_t bytes[SAMPLE_PAIRS * 4]) {
  uint32_t total = 0U;
  for (uint32_t i = 0U; i < 8U; i++) {
    total += bytes[i];
  }
  return total;
}

static inline uint32_t samples_rows(const uint8_t (*rows)[4], uint32_t count) {
  return rows[count - 1U][3];
}

static inline uint32_t samples_apply(uint32_t (*change)(uint32_t code),
                                     uint32_t code) {
  return change(code);
}

static inline uint32_t samples_start(VOID) { return 9U; }

static const samples_t samples = {
    samples_fill,  samples_sum,
    samples_rows,  samples_apply,
    samples_start, {samples_fill, samples_fill},
    {samples_apply, samples_apply}};

static uint32_t (*samples_hook)(uint8_t bytes[8],
                                uint32_t first) = samples_fill;

#endif
