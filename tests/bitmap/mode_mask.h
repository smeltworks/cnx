#ifndef MODE_MASK_H
#define MODE_MASK_H

/* Integer literals: cnx reads each value and types it as a literal's */
#define MODE_MASK 0x40
#define MODE_RUN_MASK 0x42
#define MODE_DIVISOR 0x01
#define MODE_LOW 0x03
#define MODE_RUN_BIT 0x01

/* Casts: cnx cannot read their values or know their types */
#define MODE_CAST_ONE ((unsigned char)1)

#endif
