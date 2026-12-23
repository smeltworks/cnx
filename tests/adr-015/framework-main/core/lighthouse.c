// The entry calls illuminate() and then revolve() again and again, with the
// prototypes the program's functions have
void illuminate(void);
void revolve(void);

int lighthouseEntry(void)
{
    illuminate();
    for (;;) {
        revolve();
    }
    return 0;
}
