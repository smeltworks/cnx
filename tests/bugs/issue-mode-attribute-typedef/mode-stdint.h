/**
 * The <stdint.h> names as avr-libc declares them: GCC's `mode` attribute
 * gives each its width, and the specifiers spell `unsigned int` for every
 * one. No other header is included, so these are the only declarations of
 * the names the run reads.
 */
#ifndef MODE_ATTRIBUTE_STDINT_H
#define MODE_ATTRIBUTE_STDINT_H

typedef unsigned int uint8_t __attribute__((__mode__(__QI__)));
typedef unsigned int uint16_t __attribute__((__mode__(__HI__)));

extern uint8_t *mode_bytes;
extern uint16_t *mode_words;

/* Writes one two-byte word through `out` */
void mode_fill(uint16_t *out);

#endif /* MODE_ATTRIBUTE_STDINT_H */
