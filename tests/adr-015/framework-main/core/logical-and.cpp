// latch() runs only when the left operand of && is true
int armed;
void latch(void);
void release(void);

void latchEntry(void)
{
    armed && latch();
    release();
}
