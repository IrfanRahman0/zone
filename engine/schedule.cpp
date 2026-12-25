#include "schedule.hpp"

#include <stdexcept>

// The circle method: the last team stays put while the others rotate one place
// each round. The second half repeats the first with home and away swapped.
std::vector<Match> makeSchedule(int teamCount) {
    if (teamCount < 4 || teamCount % 2 != 0)
        throw std::invalid_argument("a league needs an even number of teams, at least 4");

    const int rotating = teamCount - 1;
    std::vector<Match> schedule;
    schedule.reserve(teamCount * rotating);
    for (int round = 0; round < rotating; ++round) {
        for (int pair = 0; pair < teamCount / 2; ++pair) {
            const int a = (round + pair) % rotating;
            const int b = pair == 0 ? rotating : (round + rotating - pair) % rotating;
            // Swapping sides on alternate matches spreads out home games.
            const bool aAtHome = (pair == 0 ? round : pair) % 2 == 0;
            schedule.push_back({aAtHome ? a : b, aAtHome ? b : a, round + 1});
        }
    }
    const std::size_t firstHalf = schedule.size();
    for (std::size_t i = 0; i < firstHalf; ++i)
        schedule.push_back({schedule[i].away, schedule[i].home, schedule[i].round + rotating});
    return schedule;
}
