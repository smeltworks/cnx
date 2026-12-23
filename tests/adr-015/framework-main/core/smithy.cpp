// The entry defines a union by the name swage, and then calls swage() and
// hammer() again and again
void swage(void);
void hammer(void);

int smithyEntry(void)
{
    union swage { int whole; char part; };
    swage();
    for (;;) {
        hammer();
    }
    return 0;
}
