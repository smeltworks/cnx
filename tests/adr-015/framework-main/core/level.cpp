// Calls functions that take parameters, a value and an object's address
#include <stdint.h>
struct Pad;
void level(uint32_t height);
void settle(void);
void stamp(struct Pad *pad);
void blot(void);
extern struct Pad *thePad;

void levelEntry(void)
{
    level(5);
    stamp(thePad);
    settle();
    blot();
}
