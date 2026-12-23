// The entry's local musket hides the type of its name, so `musket &
// chamber()` and `musket && volley()` are operations, as a `&` and a `&&`
// always are in C, which has no references: chamber() runs, and then
// volley() again and again
typedef int musket;

_Bool chamber(void);
_Bool volley(void);

int arsenalEntry(void)
{
    int musket = 1;
    musket & chamber();
    for (; musket && volley();) {
    }
    return 0;
}
