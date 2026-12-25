#pragma once
#include "results.hpp"
#include <istream>
#include <string>
#include <vector>

// 1.0 is an average team. Higher attack is better; higher defense concedes more.
struct Team {
    std::string name;
    double attack, defense;
};

struct League {
    std::vector<Team> teams;
    double homeAverage, awayAverage;  // goals per match
    double uncertainty = 0;           // see RatingSettings
};

// How much to trust each kind of evidence. A weight of 0.5 counts a match as half.
// Tuned on 2016-17 to 2022-23 with `accuracy-test --tune`, then rounded.
struct RatingSettings {
    double previousWeight = 0.4;     // last season's Premier League matches
    double promotedWeight = 0.28;    // last season's Championship matches
    double averageGames = 3.6;       // made-up average games, so short records are not extreme
    double promotedAttack = 0.63;    // how much of a Championship attack survives promotion
    double promotedDefense = 1.97;   // how much more a promoted team concedes

    // How far a team's real strength may be from its rating. 0.1 means about 10%
    // either way. Covers rating mistakes and teams changing during a season.
    double uncertainty = 0.16;
};

// The teams that appear in these matches, in alphabetical order.
std::vector<std::string> teamsIn(const std::vector<Result>& results);

// Rates `teams` from this season so far, using last season as extra evidence.
// `secondTier` supplies last season's results for promoted teams.
League rateTeams(const std::vector<std::string>& teams, const std::vector<Result>& current,
                 const std::vector<Result>& previous, const std::vector<Result>& secondTier,
                 const RatingSettings& settings = {});

// The same, for every team in `current`.
League rateTeams(const std::vector<Result>& current,
                 const std::vector<Result>& previous,
                 const std::vector<Result>& secondTier);

// A rated league as text, so it can be simulated later without the match results.
// Numbers keep every digit: reading the text back gives exactly the same league.
std::string writeLeague(const League& league);
// Throws std::runtime_error naming the file and line if something is wrong.
League readLeague(std::istream& in, const std::string& name);
