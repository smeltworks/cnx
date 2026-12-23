// The entry calls the program's incubate(), and then, again and again, a
// local by the name incubate that each of two conditions declares, a pointer
// to warmth(), and the program's turnEggs()
static void warmth(void) {}

void incubate(void);
void turnEggs(void);

int hatcheryEntry(void)
{
    incubate();
    for (;;) {
        if (void (*incubate)(void) = warmth) {
            incubate();
        }
        while (auto *incubate = &warmth) {
            incubate();
            break;
        }
        turnEggs();
    }
    return 0;
}
