#include "results.hpp"

#include "text.hpp"

#include <fstream>
#include <stdexcept>

std::vector<Result> readResults(std::istream& in, const std::string& name) {
    std::vector<Result> results;
    std::string line;
    int lineNumber = 0;
    while (nextLine(in, line, lineNumber)) {
        const auto fail = [&](const std::string& why) {
            throw std::runtime_error(name + ":" + std::to_string(lineNumber) + ": " + why);
        };

        if (lineNumber == 1) {
            if (line != "date,home,away,home_goals,away_goals") fail("unexpected header");
            continue;
        }
        if (line.empty()) continue;

        const auto fields = splitCommas(line);
        if (fields.size() != 5) fail("expected 5 columns");
        Result result{fields[0], fields[1], fields[2], 0, 0};
        if (result.home.empty() || result.away.empty()) fail("missing team name");
        if (result.home == result.away) fail("a team cannot play itself");
        if (!parseNumber(fields[3], result.homeGoals) || !parseNumber(fields[4], result.awayGoals) ||
            result.homeGoals < 0 || result.awayGoals < 0)
            fail("goals must be whole numbers");
        results.push_back(std::move(result));
    }
    return results;
}

std::vector<Result> loadResults(const std::string& path) {
    std::ifstream file(path);
    if (!file) throw std::runtime_error("cannot open " + path);
    return readResults(file, path);
}
