#include "slots.h"

uint8_t c_first(int32_t *values) {
    (void)values;
    return 3U;
}

uint8_t c_first_row(int32_t (*rows)[3]) {
    (void)rows;
    return 4U;
}

static uint8_t c_handler(int32_t values[2]) {
    (void)values;
    return 7U;
}

static uint8_t c_array_callback(int32_t values[2]) {
    (void)values;
    return 8U;
}

static uint8_t c_grid(int32_t grid[2][3]) {
    (void)grid;
    return 9U;
}

/* Each writes through its slot: the caller sees it only if it passed its address */
void take_slot(Handler **slot) {
    *slot = c_handler;
}

void take_array_slot(ArrayCallback *slot) {
    *slot = c_array_callback;
}

void take_grid(Grid **slot) {
    *slot = c_grid;
}

uint8_t c_call(Callback callback) {
    int32_t values[2] = {1, 2};
    return callback(values);
}

uint8_t c_call_rows(RowsCallback callback) {
    int32_t grid[2][3] = {{1, 2, 3}, {4, 5, 6}};
    return callback(grid);
}
