#ifndef STRUCT_CONVERSION_CLASS_HPP
#define STRUCT_CONVERSION_CLASS_HPP
/* E0971 judges no C++ class: its own constructors may convert */
class Meters {
public:
    Meters(int v) : value(v) {}
    int value;
};
#endif
