#pragma once
#include <istream>
#include <string>
#include <vector>

// One match that has already been played.
struct Result {
    std::string date, home, away;
    int homeGoals, awayGoals;
};

// Reads "date,home,away,home_goals,away_goals" rows after a header line.
// Throws std::runtime_error naming the file and line if a row is bad.
std::vector<Result> readResults(std::istream& in, const std::string& name);
std::vector<Result> loadResults(const std::string& path);
