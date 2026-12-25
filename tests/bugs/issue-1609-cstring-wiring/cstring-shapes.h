/*
 * #1609: C callback types whose parameters are the C types a cnx `cstring`
 * and an array of them have, each spelled another way, and ones that are not.
 */
#ifndef CSTRING_SHAPES_H
#define CSTRING_SHAPES_H

#include <stdint.h>

typedef char line_t[16];
typedef const char *names_t[2];
typedef const char *const fixed_text_t;

typedef void (*text_cb_t)(const char *text);
typedef void (*line_cb_t)(const line_t line);
typedef void (*label_cb_t)(char *out, const char *text);
typedef void (*texts_cb_t)(const char *const *texts);
typedef void (*slots_cb_t)(const char **slots);
typedef void (*names_cb_t)(names_t names);
typedef void (*fixed_cb_t)(fixed_text_t *texts);

/* None of these is const char*, or an array of it */
typedef void (*writes_cb_t)(char *text);
typedef void (*volatile_cb_t)(const volatile char *text);
typedef void (*rows_cb_t)(const char (*rows)[8]);
typedef void (*done_cb_t)(void (*done)(void));
typedef void (*report_cb_t)(char *out, char *text);
/* An array typedef is the pointer C reads the parameter as (C11 6.7.6.3p7) */
typedef const char lines_t[2][16];
typedef void (*buffer_cb_t)(line_t line);
typedef void (*lines_cb_t)(lines_t lines);
typedef void (*held_cb_t)(const names_t names);
typedef void (*polled_cb_t)(volatile line_t line);

typedef struct units {
  names_t names;
} Units;

static const Units unit_table = {{"volt", "amp"}};

static inline void hear_text(text_cb_t handler) { handler("text"); }

static inline void hear_line(line_cb_t handler) {
  const line_t line = "line";
  handler(line);
}

/* A cnx function that returns a string fills the first parameter */
static inline uint32_t hear_label(label_cb_t handler) {
  char out[9] = "";
  handler(out, "label");
  return (out[0] == 'o') ? 1u : 0u;
}

static inline void hear_texts(texts_cb_t handler) {
  const char *const texts[2] = {"first", "second"};
  handler(texts);
}

/* Whether the callee wrote the second element over the first */
static inline uint32_t hear_slots(slots_cb_t handler) {
  const char *slots[2] = {"old", "new"};
  handler(slots);
  return (slots[0] == slots[1]) ? 1u : 0u;
}

static inline uint32_t hear_names(names_cb_t handler) {
  names_t names = {"old", "new"};
  handler(names);
  return (names[0] == names[1]) ? 1u : 0u;
}

static inline void hear_held(held_cb_t handler) {
  const names_t names = {"first", "held"};
  handler(names);
}

static inline void poll_line(volatile char *line) { line[0] = 'p'; }
static inline void clear_line(char *line) { line[0] = 'c'; }

static inline uint32_t hear_polled(polled_cb_t handler) {
  volatile line_t line = "line";
  handler(line);
  return (line[0] == 'p') ? 1u : 0u;
}

void hear_fixed(fixed_cb_t handler);
void hear_writes(writes_cb_t handler);
void hear_volatile(volatile_cb_t handler);
void hear_rows(rows_cb_t handler);
void hear_done(done_cb_t handler);
void hear_report(report_cb_t handler);
void hear_buffer(buffer_cb_t handler);
void hear_lines(lines_cb_t handler);

#endif /* CSTRING_SHAPES_H */
