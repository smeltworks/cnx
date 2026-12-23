// The entry calls rivet() and then, again and again, careen(), after a block
// whose declaration declares, past its first declarator and the commas after
// it, a local by the name rivet and a pointer by the name careen
void rivet(void);
void careen(void);

int shipyardEntry(void)
{
    rivet();
    for (;;) {
        {
            int bolts = 0, rivet = 1, *careen = &bolts;
            bolts = rivet + *careen;
        }
        careen();
    }
    return 0;
}
