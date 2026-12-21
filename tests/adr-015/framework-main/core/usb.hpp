// Names tether() the ways the STM32duino core and Arduino's libraries name
// setup(), and more ways a framework names a function's name for something
// else, and names drift() as an inline function's local. A call at file scope
// reaches none of them.
#ifndef USB_HPP
#define USB_HPP

struct Request {
    int kind;
};

namespace arduino {

// As cores/arduino/api/PluggableUSB.h declares PluggableUSBModule: member
// functions, their parameters, and a member the class's friend calls
class Module {
public:
    Module(int endpoints) : endpoints(endpoints) {}

protected:
    virtual bool tether(Request &tether) = 0;
    virtual int describe(Request &tether) = 0;

    int endpoints;
    Module *next = nullptr;

    friend class Port;
};

// As PluggableUSB.h declares PluggableUSB_
class Port {
public:
    bool tether(Request &tether);

private:
    Module *rootNode = nullptr;
};

// As PluggableUSB.cpp defines PluggableUSB_::setup() outside its class
inline bool Port::tether(Request &tether)
{
    for (Module *node = rootNode; node != nullptr; node = node->next) {
        if (node->tether(tether)) {
            return true;
        }
    }
    return false;
}

// As Arduino's HID library derives HID_ from PluggableUSBModule
class Device : public Module {
public:
    Device(void) : Module(1) {}

protected:
    bool tether(Request &request) override;
    int describe(Request &request) override;
};

// A class that calls a member its base declares
class Socket : public Module {
public:
    Socket(void) : Module(1) {}
    bool plug(Request &request) { return tether(request); }
};

} // namespace arduino

// As libraries/SrcWrapper declares HardwareTimer, whose constructor, defined
// outside the class, calls its member setup(); a class may be final too
class Timer final {
public:
    Timer(int *instance);
    void tether(int *instance);
};

inline Timer::Timer(int *instance)
{
    tether(instance);
}

inline void Timer::tether(int *instance)
{
    (void)instance;
}

// A member a constructor initializes
class Wire {
public:
    Wire() : tether(0) {}

private:
    int tether;
};

// A member a member function calls
class Relay {
public:
    void tether(void);
    void pulse(void) { tether(); }
};

// A member function's local and parameter, in a class with no member by the
// name: one function defined inside the class, one outside it
class Meter {
public:
    int count(void)
    {
        int tether = 0;
        return tether;
    }
    int read(int tether);
};

inline int Meter::read(int tether)
{
    return tether;
}

// A member a using-declaration brings in from a base no class names
template <class Base>
class Adapter : public Base {
public:
    using Base::tether;
};

// A static member a nested class's member function calls
class Hub {
public:
    static void tether(void);

    class Link {
    public:
        void bind(void) { tether(); }
    };
};

// A pointer-to-function member of a typedef'd structure
typedef struct {
    void (*tether)(void);
} Callbacks;

// An enum class's enumerator
enum class Phase { tether, idle };

// An inline function's local, by the name of the function that reads
inline int steady(int amount)
{
    int drift = amount;
    return drift;
}

// A declaration's parameter
void configure(int tether);

void tether(void);
void drift(void);

// An inline call operator, and a member after its definition
class Trigger {
public:
    int operator()(void) { return 0; }
    int tether;
};

// A call operator defined outside its class, and its parameter
class Strobe {
public:
    void operator()(int tether);
};

inline void Strobe::operator()(int tether)
{
    (void)tether;
}

// A base a typedef names by its own structure's name, as a C header names
// one, and a derived class's call of the base's member
typedef struct Anchor {
    void tether(void) {}
} Anchor;

class Mooring : public Anchor {
public:
    void secure(void) { tether(); }
};

// A member function's call of a member, beside a local class whose member
// function names the function at file scope again, which only it sees
class Winch {
public:
    void tether(int turns) { (void)turns; }
    void reel(void)
    {
        struct Brake {
            void grip(void) { using ::tether; }
        };
        tether(1);
    }
};

// A member function's calls of a member after an operator's `&&` and `*`,
// in a return and in a condition
class Latch {
public:
    bool tether(void) { return armed; }
    bool ready(void) { return armed && tether(); }
    int scaled(void) { return gain * tether(); }
    void fire(void)
    {
        if (armed && tether()) {
            armed = false;
        }
    }

private:
    bool armed = false;
    int gain = 1;
};

// Operator functions whose attributes come between their symbol and their
// parameter list, and their parameters
class Gauge {
public:
    Gauge operator+ [[deprecated, nodiscard]] (Gauge tether) const
    {
        return tether;
    }
    Gauge operator- [[deprecated("use operator+")]] (Gauge tether) const
    {
        return tether;
    }
};

// A function whose attribute comes between its name and its parameter
// list, and its parameter
inline int measure [[nodiscard]] (int tether)
{
    return tether;
}

// A member defined outside its class, an attribute between its name and its
// parameter list, and its call of a member
class Spool {
public:
    void tether(void) {}
    void wind(void);
};

inline void Spool::wind [[gnu::cold]] (void)
{
    tether();
}

#endif
