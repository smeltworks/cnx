// The entry declares a local by the name braid, a pointer to splice(), whose
// type `__typeof__` gives, and calls it: the program's braid() never runs
// before spool() again and again
static void splice(void) {}

void braid(void);
void spool(void);

int ropewalkEntry(void)
{
    __typeof__(&splice) braid(&splice);
    braid();
    for (;;) {
        spool();
    }
    return 0;
}
