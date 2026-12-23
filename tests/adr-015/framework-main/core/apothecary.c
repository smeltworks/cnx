// The entry defines a structure whose tag is distill, which C keeps apart
// from functions, and calls distill() and then dispense() again and again
void distill(void);
void dispense(void);

int apothecaryEntry(void)
{
    struct distill {
        int unused;
    };
    distill();
    for (;;) {
        dispense();
    }
    return 0;
}
