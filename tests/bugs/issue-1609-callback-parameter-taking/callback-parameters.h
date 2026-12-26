/*
 * #1609: C callback types that spell a parameter's pointer otherwise than
 * with a `*` of their own, through a typedef, as an array or as a function,
 * and those that take a copy. Each `hear_...` calls the function it is given
 * and returns what it left; `see_...` leaves nothing to return.
 */
#ifndef CALLBACK_PARAMETERS_H
#define CALLBACK_PARAMETERS_H

#include <stdint.h>

typedef struct sample_pair {
  uint32_t low;
  uint32_t high;
} Sample;

typedef uint32_t* count_ref_t;
typedef const uint32_t* count_view_t;
typedef Sample* sample_ref_t;
typedef const Sample* sample_view_t;
typedef uint8_t quad_t[4];
typedef const uint8_t quad_view_t[4];
typedef const char* const label_t;
typedef uint8_t* bytes_t;
typedef struct task_block* task_t;
typedef uint32_t tick_f(void);
typedef uint32_t (*tick_ptr_t)(void);

typedef void (*count_ref_cb_t)(count_ref_t count);
typedef void (*count_view_cb_t)(count_view_t count);
typedef void (*sample_ref_cb_t)(sample_ref_t sample);
typedef void (*sample_view_cb_t)(sample_view_t sample);
typedef void (*quad_cb_t)(quad_t data);
typedef void (*quad_view_cb_t)(const quad_t data);
typedef void (*view_quad_cb_t)(quad_view_t data);
typedef void (*array_cb_t)(uint8_t data[4]);
typedef void (*array_view_cb_t)(const uint8_t data[4]);
typedef void (*rows_cb_t)(quad_t rows[2]);
typedef void (*labels_cb_t)(label_t* labels);
typedef void (*bytes_cb_t)(uint8_t* data);
typedef void (*task_cb_t)(task_t task);
typedef void (*tick_cb_t)(tick_f* source);
typedef void (*slot_cb_t)(tick_ptr_t* slot);

/* A callback type's own alias */
typedef count_view_cb_t count_alias_cb_t;

/* What C copies, a pointer to a function among them */
typedef uint32_t count_t;
typedef enum { LEVEL_LOW, LEVEL_HIGH } level_t;
typedef enum tint { TINT_RED, TINT_BLUE } tint_t;

typedef void (*count_copy_cb_t)(count_t count);
typedef void (*sample_copy_cb_t)(Sample sample);
typedef void (*level_copy_cb_t)(level_t level);
typedef void (*tint_copy_cb_t)(tint_t tint);
typedef void (*tick_copy_cb_t)(tick_ptr_t source);

static inline uint32_t hear_count(count_ref_cb_t handler) {
  uint32_t count = 4u;
  handler(&count);
  return count;
}

static inline void see_count(count_view_cb_t handler) {
  const uint32_t count = 5u;
  handler(&count);
}

static inline void see_alias(count_alias_cb_t handler) {
  const uint32_t count = 6u;
  handler(&count);
}

static inline uint32_t hear_sample(sample_ref_cb_t handler) {
  Sample sample = {7u, 8u};
  handler(&sample);
  return sample.low;
}

static inline void see_sample(sample_view_cb_t handler) {
  const Sample sample = {9u, 10u};
  handler(&sample);
}

static inline uint32_t hear_quad(quad_cb_t handler) {
  quad_t data = {1u, 2u, 3u, 4u};
  handler(data);
  return data[1];
}

static inline void see_quad(quad_view_cb_t handler) {
  const quad_t data = {5u, 6u, 7u, 8u};
  handler(data);
}

static inline void see_view_quad(view_quad_cb_t handler) {
  quad_view_t data = {6u, 7u, 8u, 9u};
  handler(data);
}

static inline uint32_t hear_array(array_cb_t handler) {
  uint8_t data[4] = {1u, 2u, 3u, 4u};
  handler(data);
  return data[1];
}

static inline void see_array(array_view_cb_t handler) {
  const uint8_t data[4] = {7u, 8u, 9u, 10u};
  handler(data);
}

static inline uint32_t hear_rows(rows_cb_t handler) {
  quad_t rows[2] = {{1u, 2u, 3u, 4u}, {5u, 6u, 7u, 8u}};
  handler(rows);
  return rows[1][2];
}

static inline void see_labels(labels_cb_t handler) {
  label_t labels[2] = {"one", "three"};
  handler(labels);
}

static inline void copy_count(count_copy_cb_t handler) { handler(16u); }

static inline void copy_sample(sample_copy_cb_t handler) {
  const Sample sample = {17u, 18u};
  handler(sample);
}

static inline void copy_level(level_copy_cb_t handler) { handler(LEVEL_LOW); }

static inline void copy_tint(tint_copy_cb_t handler) { handler(TINT_RED); }

static inline uint32_t letters(const char* text) {
  uint32_t count = 0u;
  while (text[count] != '\0') {
    count++;
  }
  return count;
}

static inline void see_bytes(bytes_cb_t handler) {
  uint8_t data[2] = {11u, 12u};
  handler(data);
}

static inline uint32_t byte_at(const uint8_t* data, uint32_t at) {
  return data[at];
}

static inline void see_task(task_cb_t handler) {
  static uint32_t task = 13u;
  handler((task_t)&task);
}

static inline uint32_t task_number(const struct task_block* task) {
  return *(const uint32_t*)task;
}

static inline uint32_t fourteen(void) { return 14u; }

static inline void see_tick(tick_cb_t handler) { handler(fourteen); }

static inline void copy_tick(tick_copy_cb_t handler) { handler(fourteen); }

static inline uint32_t hear_slot(slot_cb_t handler) {
  tick_ptr_t slot = fourteen;
  handler(&slot);
  return slot();
}

#endif
