// The entry calls the program's preserve(), and then, again and again, a
// local by the name preserve that a block declares, a pointer to pickle(),
// and the program's portion()
static void pickle(void) {}

void preserve(void);
void portion(void);

int larderEntry(void)
{
    preserve();
    for (;;) {
        {
            decltype(&pickle) preserve = &pickle;
            preserve();
        }
        portion();
    }
    return 0;
}
