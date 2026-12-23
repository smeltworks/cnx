// The entry calls bend() and then coax() again and again
void bend(void);
void coax(void);

int espalierEntry(void)
{
    bend();
    for (;;) {
        coax();
    }
    return 0;
}
