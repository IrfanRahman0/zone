#pragma once
#include "changes.hpp"
#include "schedule.hpp"
#include "strength.hpp"
#include <algorithm>
#include <cstdint>
#include <vector>

struct Outcome {
    double averagePoints = 0;
    double pointsSpread = 0;           // standard deviation: the usual distance from the average
    std::vector<double> positionOdds;  // [0] is the chance of finishing 1st
};

// One match, ready to simulate.
struct Fixture {
    int home, away;
    double homeGoals, awayGoals;  // expected, before momentum
    double homeExpected;          // see expectedResult; the away team's is the opposite
    bool isSet = false;           // the user chose the score
    int setHomeGoals = 0, setAwayGoals = 0;
};

// Stage 1: works out everything that is the same in every simulated season.
std::vector<Fixture> prepare(const League& league, const std::vector<Match>& schedule, const Changes& changes);

// Turns one random number `u` (0 to 1) into a goal count averaging `mean`.
int poisson(double mean, double u);

struct Forecast {
    double win, draw, loss;  // for the first team, adding up to 1
};

Forecast forecast(double meanGoalsFor, double meanGoalsAgainst);

// The average result if a win is 1, a draw 0 and a loss -1. Near 1 means a likely win.
double expectedResult(double meanGoalsFor, double meanGoalsAgainst);

// Form runs from -1 to 1. It rises when a team does better than `expected` and
// falls when it does worse, so a favorite gains little from an easy win.
double nextForm(double form, int goalsFor, int goalsAgainst, double expected);

// Plays the whole schedule `seasons` times. One Outcome per team, in League order.
// Any number of threads gives exactly the same answer.
std::vector<Outcome> simulate(const League& league, const std::vector<Match>& schedule,
                              int seasons, std::uint64_t seed, const Changes& changes = {}, int threads = 1);

struct PlayedMatch {
    Match match;
    int homeGoals, awayGoals;
};

// One line of the table after a round.
struct Standing {
    int team, points, goalDifference;
    int streak;  // 3 means three wins in a row, -3 three losses, 0 the last match was a draw
};

struct PlayedRound {
    std::vector<PlayedMatch> matches;
    std::vector<Standing> table;  // first place first
};

// Plays one season round by round, to watch it unfold. It is exactly the season
// that simulate() counts under the same seed; the first one is number 0.
std::vector<PlayedRound> replay(const League& league, const std::vector<Match>& schedule, std::uint64_t seed,
                                int season, const Changes& changes = {});

// How one match affects a team's chance of reaching a goal.
struct MatchImpact {
    Match match;
    double homeWin, draw, awayWin;  // the team's chance after each result

    double swing() const { return std::max({homeWin, draw, awayWin}) - std::min({homeWin, draw, awayWin}); }
};

// Swaps the result of every match in every simulated season (to 1-0, 1-1 and
// 0-1) and checks whether `team` finishes from `first` to `last`. Biggest swing
// first. Momentum caused by a swapped result is not followed into later matches.
std::vector<MatchImpact> matchImpacts(const League& league, const std::vector<Match>& schedule, int seasons,
                                      std::uint64_t seed, const Changes& changes, int team, int first, int last,
                                      int threads = 1);

// The chance of finishing between two positions, counting both. 1 is first place.
double oddsOfFinishing(const Outcome& outcome, int first, int last);
