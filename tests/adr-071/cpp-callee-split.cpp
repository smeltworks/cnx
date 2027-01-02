#include "cpp-callee-split.h"
#include "cpp-callee-split.hpp"

static float floats[4] = {1.0F, 2.0F, 3.0F, 4.0F};
static uint8_t bytes[4] = {10U, 20U, 30U, 40U};
static uint32_t filled = 0U;

void split_fill(void) {
    filled = callee_split::FILLED;
}

void split_fill(uint32_t *out) {
    *out = filled;
}

void split_show(void) {
}

void split_show(const uint32_t *value) {
    filled += *value;
}

float *split_grab(void) {
    return floats;
}

uint8_t *split_grab(int which) {
    return &bytes[which];
}

float *split_hold(void) {
    return floats;
}

float *split_hold(int which) {
    return &floats[which];
}

uint32_t split_sum(const uint8_t cells[4]) {
    return static_cast<uint32_t>(cells[0]) + cells[1] + cells[2] + cells[3];
}
