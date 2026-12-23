// The entry defines a scoped enumeration by the name flail, which hides the
// program's function in the block, and makes a value of it: the program's
// flail() never runs before garner() again and again
void flail(void);
void garner(void);

int threshingEntry(void)
{
    enum class flail { idle };
    flail();
    for (;;) {
        garner();
    }
    return 0;
}
