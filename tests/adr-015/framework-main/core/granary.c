// The entry calls moisten() and then germinate() again and again, with the
// prototypes the program's functions have
void moisten(void);
void germinate(void);

int granaryEntry(void)
{
    moisten();
    for (;;) {
        germinate();
    }
    return 0;
}
