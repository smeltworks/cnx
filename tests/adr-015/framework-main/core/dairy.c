// A C file names its flag `new`, a word only C++ keeps, and its entry's loop
// runs while `new && curdle()` holds, after churn(): C has no references,
// so the `&&` is an operator and the condition calls curdle()
#include <stdbool.h>

void churn(void);
bool curdle(void);

int new;

void dairyEntry(void)
{
    churn();
    for (; new && curdle();) {
    }
}
