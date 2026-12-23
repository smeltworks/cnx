// Declares the program's assay() and an overload of it, beside an entry that
// calls the overload by its plain name, and then smelt()
void assay(unsigned grade);
void assay(const char *ore);
void smelt(void);

int smelterEntry(void)
{
    assay("copper");
    for (;;) {
        smelt();
    }
    return 0;
}
