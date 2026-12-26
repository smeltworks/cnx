#ifndef POINTERS_H
#define POINTERS_H

#include <stdint.h>

/* C passes an array parameter as a pointer to its element, so each of these
   pointers is an argument for `bytes[8]`, and `words` is not */
typedef struct {
  uint32_t value;
} word_t;

static uint8_t pointers_bytes[8] = {4U, 0U, 0U, 0U, 0U, 0U, 0U, 1U};
static uint8_t pointers_few[4] = {4U, 0U, 0U, 1U};
static word_t pointers_word = {4U};
static uint8_t *pointers_data = pointers_bytes;
static word_t *pointers_words = &pointers_word;
static uint8_t *pointers_slots[2] = {pointers_bytes, pointers_bytes};
static uint8_t **pointers_slot = pointers_slots;

enum { POINTERS_SLOTS = 4 };

typedef struct {
  const uint8_t *data;
  word_t *words;
  volatile uint8_t *port;
  uint32_t count;
  uint8_t few[2];
  uint8_t eight[8];
} box_t;

static box_t pointers_box = {
    pointers_bytes, &pointers_word, pointers_bytes, 4U, {4U, 1U},
    {4U, 0U, 0U, 0U, 0U, 0U, 0U, 1U}};
static const box_t *pointers_held = &pointers_box;

#define POINTERS_SIZE 5
#define POINTERS_DATA pointers_data

static inline uint8_t *pointers_get(void) { return pointers_bytes; }

static inline const uint8_t *pointers_read(void) { return pointers_bytes; }

static inline word_t *pointers_where(void) { return &pointers_word; }

static inline uint32_t pointers_ends(const uint8_t bytes[8]) {
  return (uint32_t)bytes[0] + bytes[7];
}

static inline uint32_t pointers_first(const uint8_t bytes[]) {
  return bytes[0];
}

static inline uint32_t pointers_store(uint8_t bytes[8], uint8_t value) {
  bytes[1] = value;
  return value;
}

static inline uint32_t pointers_pick(uint8_t *const slots[2]) {
  return slots[1][7];
}

typedef struct {
  uint32_t (*ends)(const uint8_t bytes[8]);
  uint32_t (*first)(const uint8_t bytes[]);
  uint32_t (*store)(uint8_t bytes[8], uint8_t value);
  uint32_t (*pick)(uint8_t *const slots[2]);
} readers_t;

static const readers_t readers = {pointers_ends, pointers_first,
                                  pointers_store, pointers_pick};

#endif
