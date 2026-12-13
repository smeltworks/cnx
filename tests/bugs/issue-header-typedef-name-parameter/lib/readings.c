/**
 * The C side of `readings.h`.
 */
#include "readings.h"

uint8_t noted = 0U;

uint8_t twice(uint8_t value) {
    return (uint8_t)(value * 2U);
}

reading_t scaled(reading_t value) {
    return (reading_t)(value * 10U);
}

void note(uint8_t value) {
    noted = value;
}

uint8_t next(uint8_t value) {
    return (uint8_t)(value + 1U);
}
