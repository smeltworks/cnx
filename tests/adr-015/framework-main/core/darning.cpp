// The entry calls mend() after a comma, in `knot(needle), mend();`, an
// expression, since `knot` names only a function; then it calls darn()
// again and again
void mend(void);
void darn(void);

void knot(int needle);

int darningEntry(void)
{
    int needle = 3;
    knot(needle), mend();
    for (;;) {
        darn();
    }
    return 0;
}
