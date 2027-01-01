#ifndef CALLBACK_COMPARED_H
#define CALLBACK_COMPARED_H

// x86-64 gcc makes uint64_t an unsigned long: `unsigned long long` is the
// same number under another C type, and `int` is another number
unsigned long long compared_wide(void);
int compared_signed(void);

// A function pointer C holds, which only C can set to null
extern unsigned long (*compared_hook)(void);

#endif
