// Ranks::form()'s definition groups its declarator in parentheses, as
// `void (Ranks::form(void))`, and Ranks declares no member by the name of the
// program's stand(): its call of stand() is the program's, and then it calls
// the program's dress()
void stand(void);
void dress(void);

struct Ranks {
    void form(void);
};

void (Ranks::form(void))
{
    stand();
    dress();
}
