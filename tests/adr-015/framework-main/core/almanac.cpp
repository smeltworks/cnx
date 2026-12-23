// The entry defines a structure by the name forecast, which hides the
// program's function in the block, and makes a temporary of it: the
// program's forecast() never runs before tabulate() again and again
void forecast(void);
void tabulate(void);

int almanacEntry(void)
{
    struct forecast {
        int unused;
    };
    forecast();
    for (;;) {
        tabulate();
    }
    return 0;
}
