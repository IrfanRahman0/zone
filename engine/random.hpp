#pragma once
#include <cstdint>

// A small, fast generator (SplitMix64). Each season gets its own, so results
// do not depend on the order in which seasons are simulated.
class Random {
public:
    Random(std::uint64_t seed, std::uint64_t season) : state_(mix(mix(seed) + season)) {}

    // A number from 0 up to, but not including, 1.
    double uniform() {
        state_ += 0x9e3779b97f4a7c15;
        return static_cast<double>(mix(state_) >> 11) * 0x1.0p-53;
    }

private:
    static std::uint64_t mix(std::uint64_t x) {
        x = (x ^ (x >> 30)) * 0xbf58476d1ce4e5b9;
        x = (x ^ (x >> 27)) * 0x94d049bb133111eb;
        return x ^ (x >> 31);
    }

    std::uint64_t state_;
};
