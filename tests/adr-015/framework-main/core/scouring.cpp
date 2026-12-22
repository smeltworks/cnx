// The entry names scrub() only in the operand of `||` after the address of
// an operator function, as `&Pan::operator+ || (scrub(), false)`: no call
// follows the function's name, so `||` is the built-in operator, and an
// address is never null, so its right operand never runs; then the entry
// calls wipe() again and again
void scrub(void);
void wipe(void);

struct Pan {
    Pan operator+(Pan other) const;
};

static bool scoured;

int scouringEntry(void)
{
    scoured = &Pan::operator+ || (scrub(), false);
    for (;;) {
        wipe();
    }
    return 0;
}
