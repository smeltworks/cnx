/**
 * The C side of `hand.h`.
 */
#include "hand.h"

int32_t hand_value(HAND_ARGS) {
    return p->x + p->y;
}
