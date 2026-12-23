// The entry calls veneer() and then lacquer() again and again; firstCoat(),
// in the same file, returns veneer as a value
typedef void (*Hook)(void);

void veneer(void);
void lacquer(void);

Hook firstCoat(void)
{
    return veneer;
}

int joineryEntry(void)
{
    veneer();
    for (;;) {
        lacquer();
    }
    return 0;
}
