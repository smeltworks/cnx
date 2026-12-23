// The entry declares a local by the name perch, a pointer to roost(), whose
// type `decltype` gives, and calls it: the program's perch() never runs
// before preen() again and again
static void roost(void) {}

void perch(void);
void preen(void);

int aviaryEntry(void)
{
    decltype(&roost) perch(&roost);
    perch();
    for (;;) {
        preen();
    }
    return 0;
}
