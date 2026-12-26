#ifndef MESSAGE_H
#define MESSAGE_H

#include <stdint.h>

/* An attribute stands before each tag, or before a member */
enum __attribute__((packed)) level { LEVEL_LOW = 1, LEVEL_HIGH = 6 };

struct __attribute__((packed)) Header {
  uint8_t kind;
  uint32_t value;
};

typedef struct __attribute__((packed, aligned(4))) {
  uint8_t kind;
  __attribute__((aligned(4))) uint32_t value;
} Payload;

typedef union __attribute__((aligned(4))) {
  uint32_t word;
  uint8_t bytes[4];
} Register;

/* An attribute behind a declarator, which was read before */
struct Sample {
  uint32_t count __attribute__((aligned(4)));
} __attribute__((packed));

static inline uint32_t doubled(uint32_t value) { return value * 2U; }

#endif
