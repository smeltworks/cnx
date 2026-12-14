#ifndef CALIBRATION_H
#define CALIBRATION_H

/* What lib/sensor.h's `#include <calibration.h>` names: an angle include is
 * searched for along the -I list, which holds this directory. No header here
 * includes a system one, so cnx's own walk of the includes decides what is
 * declared. */
static inline unsigned char calibration_offset(void) {
    return 2;
}

#endif
