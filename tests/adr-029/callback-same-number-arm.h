#ifndef CALLBACK_SAME_NUMBER_ARM_H
#define CALLBACK_SAME_NUMBER_ARM_H

#include <stdint.h>

// arm-none-eabi-gcc makes uint32_t an unsigned long and int32_t a long, so
// each `int` here is another C type of the same 32 bits
unsigned int same_arm_clock(void);
// NEGATIVE CONTROL -- the type `u32 tickSource()` has here: no function
// stands between it and the place
unsigned long same_arm_millis(void);

// Arduino's `Wire.onReceive` takes its handler so
typedef void (*same_arm_receive_t)(int count);
void same_arm_on_receive(same_arm_receive_t handler);

// A struct a header names only by its tag, an array and a pointer to a
// function, each passed on as it is
struct same_arm_frame {
    int length;
};
typedef void (*same_arm_done_t)(void);
typedef int (*same_arm_send_t)(const struct same_arm_frame *frame, uint8_t bytes[4], same_arm_done_t done);
void same_arm_on_send(same_arm_send_t sender);

#endif
