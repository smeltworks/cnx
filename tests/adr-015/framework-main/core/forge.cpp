// Declares the program's temper() and an overload of it, beside an entry
// that calls the overload by the name the qualifier :: alone gives it, and
// then quench()
void temper(unsigned heat);
void temper(const char *alloy);
void quench(void);

int forgeEntry(void)
{
    ::temper("steel");
    for (;;) {
        quench();
    }
    return 0;
}
