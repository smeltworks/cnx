// A C file that takes one of the program's functions as a value
void ring(void);
void chime(void);

void (*hook)(void) = ring;

void valueEntry(void)
{
    chime();
}
