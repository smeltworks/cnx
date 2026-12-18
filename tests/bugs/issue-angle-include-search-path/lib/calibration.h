#ifndef LIB_CALIBRATION_H
#define LIB_CALIBRATION_H

/* Beside lib/sensor.h, where an angle include is never searched for */
static inline unsigned char lib_calibration_offset(void) {
    return 1;
}

#endif
