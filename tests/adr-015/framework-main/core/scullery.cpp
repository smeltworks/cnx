// scrubPots() hands lather() to a pointer inside a try block, which cnx does
// not read; the entry calls lather() and then sluice() again and again
void lather(void);
void sluice(void);
void (*whenLathered)(void);

void scrubPots(void)
{
    try {
        whenLathered = lather;
    } catch (...) {
    }
}

int sculleryEntry(void)
{
    lather();
    for (;;) {
        sluice();
    }
    return 0;
}
