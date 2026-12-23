// The entry calls pleat() after a comma, in `crease(seam), pleat();`, an
// expression, since `crease` names only a function; then it calls tuck()
// again and again
void pleat(void);
void tuck(void);

void crease(int seam);

int hemmingEntry(void)
{
    int seam = 2;
    crease(seam), pleat();
    for (;;) {
        tuck();
    }
    return 0;
}
