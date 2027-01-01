#ifndef CALLBACK_SAME_NUMBER_AVR_H
#define CALLBACK_SAME_NUMBER_AVR_H

// avr-gcc makes uint16_t an unsigned int, and unsigned short is another C
// type of the same 16 bits; its double is float's 32 bits
unsigned short same_avr_ticks(void);
double same_avr_ratio(double scale);

#endif
