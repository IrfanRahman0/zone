// Times the engine on a made-up 20-team league, so it needs no data files.
#include "simulator.hpp"

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <string>
#include <thread>

namespace {

// The fastest of several runs, in milliseconds. Slower runs are usually other
// programs getting in the way.
template <typename Work>
double milliseconds(Work work) {
    double best = 1e300;
    for (int run = 0; run < 7; ++run) {
        const auto start = std::chrono::steady_clock::now();
        work();
        best = std::min(best, std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - start).count());
    }
    return best;
}

}  // namespace

int main() {
    League league{{}, 1.55, 1.25, 0.16};
    for (int i = 0; i < 20; ++i) league.teams.push_back({"Team " + std::to_string(i), 1.4 - 0.04 * i, 0.6 + 0.04 * i});
    const auto schedule = makeSchedule(20);
    const Changes pressure{.pressure = {{0, 1.0}, {5, 0.5}}};

    const int most = std::max(1, static_cast<int>(std::thread::hardware_concurrency()));
    std::printf("10,000 seasons, in milliseconds\n\n%7s %9s %9s %9s\n", "Threads", "Odds", "Pressure", "Matters");
    for (int threads = 1;; threads = std::min(threads * 2, most)) {
        std::printf("%7d %9.1f %9.1f %9.1f\n", threads,
                    milliseconds([&] { simulate(league, schedule, 10000, 1, {}, threads); }),
                    milliseconds([&] { simulate(league, schedule, 10000, 1, pressure, threads); }),
                    milliseconds([&] { matchImpacts(league, schedule, 10000, 1, {}, 0, 1, 1, threads); }));
        if (threads == most) break;
    }
}
