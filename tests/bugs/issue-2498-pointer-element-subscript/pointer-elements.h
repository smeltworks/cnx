/* What a header declares as an array of pointers, and the data they point to */
#ifndef POINTER_ELEMENTS_H
#define POINTER_ELEMENTS_H

#include <stdint.h>

#define VENDOR_INT unsigned short
typedef VENDOR_INT vendor_count_t;

typedef const uint8_t *CsiBytes;
typedef const uint8_t *row_pair_t[2];
typedef struct { int32_t field; } Port;
typedef struct {
    const char *name;
    const uint8_t *raw;
    const uint8_t *slots[2];
} Frame;

static uint8_t pixels[2][3] = {{5, 6, 7}, {8, 9, 10}};
static Port port_store[2] = {{11}, {12}};

static CsiBytes rows[2] = {pixels[0], pixels[1]};
static const uint8_t *ptrs[2] = {pixels[0], pixels[1]};
static row_pair_t pair = {pixels[0], pixels[1]};
static uint8_t *outs[2] = {pixels[0], pixels[1]};
static uint8_t *line = pixels[1];
static const char *names[2] = {"abc", "def"};
static Port *ports[2] = {&port_store[0], &port_store[1]};

/* Controls: integers, whose bits cnx sees or a macro names */
static uint32_t words[2] = {0U, 8U};
static vendor_count_t counts[2] = {0U, 8U};

static inline Frame make_frame(void) {
    Frame frame = {"wxyz", pixels[1], {pixels[0], pixels[1]}};
    return frame;
}

#endif
