#pragma once
#include "strength.hpp"
#include <istream>
#include <string>
#include <vector>

// Teams are positions in League::teams. Rounds count from 1, both ends included.

struct Effect {  // a strength change (all rounds) or an injury (some rounds)
    int team, fromRound, toRound;
    double attackMult, defenseMult;
};

struct RestChange {
    int team, fromRound, toRound, days;
};

struct Pressure {
    int team;
    double level;  // 0 to 1
};

struct SetResult {
    int home, away, homeGoals, awayGoals;
};

struct PointsChange {
    int team, points;
};

// How many places lead to each competition, counted from the top, and how many
// teams go down. The real numbers vary with cup winners and UEFA rankings.
struct Places {
    int championsLeague = 5, europaLeague = 2, conferenceLeague = 1, relegated = 3;
};

// Everything the user changed. Empty means a normal season.
struct Changes {
    std::vector<Effect> effects;
    std::vector<RestChange> rest;
    std::vector<Pressure> pressure;
    std::vector<SetResult> results;
    std::vector<PointsChange> points;
    Places places;  // a setting for reading the odds, so not counted by size()

    std::size_t size() const {
        return effects.size() + rest.size() + pressure.size() + results.size() + points.size();
    }
};

// Reads one change per line. Lines starting with # are switched off.
// Throws std::runtime_error naming the file and line if a change is not valid.
Changes readChanges(std::istream& in, const std::string& name, const League& league);
Changes loadChanges(const std::string& path, const League& league);
