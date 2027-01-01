#ifndef CALLBACK_SAME_NUMBER_LIMITS_H
#define CALLBACK_SAME_NUMBER_LIMITS_H

// arm-none-eabi-gcc makes uint32_t an unsigned long and int32_t a long
unsigned int same_limit_clock(void);

// Another number: signed, and 16 bits
int same_limit_signed(void);
unsigned short same_limit_short(void);

// A variable of a function type: it names no one function to call
extern unsigned int (*same_limit_hook)(void);

// A number behind a pointer is not passed by value: the function writes an
// unsigned int where the caller holds a uint32_t
void same_limit_fill(unsigned int *out);

// A function that takes any number of arguments: no function can pass them
// on to it
unsigned int same_limit_format(unsigned int first, ...);
void same_limit_log(unsigned long (*format)(unsigned long first, ...));

// A pointer to a function, which the two spell another way: cnx reads no
// type from it, so it cannot say that the call it would write passes it on
typedef void (*same_limit_each_t)(int value, void (*done)(int total));
void same_limit_each(same_limit_each_t each);

#endif
