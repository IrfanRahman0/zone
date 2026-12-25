#include "changes.hpp"

#include "text.hpp"

#include <fstream>
#include <stdexcept>

namespace {

std::string trim(const std::string& text) {
    const auto first = text.find_first_not_of(" \t");
    if (first == std::string::npos) return "";
    return text.substr(first, text.find_last_not_of(" \t") - first + 1);
}

// The words of one line, read from left to right with checks.
class Line {
public:
    Line(const std::string& text, const League& league) : fields_(splitCommas(text)), league_(league) {
        for (std::string& field : fields_) field = trim(field);
    }

    const std::string& word() {
        if (next_ == fields_.size()) throw std::runtime_error("something is missing from this line");
        return fields_[next_++];
    }

    int team() {
        const std::string& name = word();
        for (std::size_t i = 0; i < league_.teams.size(); ++i)
            if (league_.teams[i].name == name) return static_cast<int>(i);
        throw std::runtime_error("unknown team '" + name + "', names must match the table exactly");
    }

    int whole(const std::string& what, int low, int high) {
        int value = 0;
        if (!parseNumber(word(), value) || value < low || value > high)
            throw std::runtime_error(what + " must be a whole number from " + std::to_string(low) + " to " +
                                     std::to_string(high));
        return value;
    }

    double decimal(const std::string& what, double low, double high, const std::string& range) {
        double value = 0;
        // Written this way round so that "nan" is rejected too.
        if (!parseNumber(word(), value) || !(value >= low && value <= high))
            throw std::runtime_error(what + " must be a number from " + range);
        return value;
    }

    // "attack, 0.9" or "defense, 1.1"
    Effect effect(int team, int fromRound, int toRound) {
        const std::string part = word();
        if (part != "attack" && part != "defense") throw std::runtime_error("expected 'attack' or 'defense'");
        const double multiplier = decimal("the multiplier", 0.1, 3, "0.1 to 3");
        return {team, fromRound, toRound, part == "attack" ? multiplier : 1, part == "defense" ? multiplier : 1};
    }

    void finish() const {
        if (next_ != fields_.size()) throw std::runtime_error("this line has too many parts");
    }

private:
    std::vector<std::string> fields_;
    std::size_t next_ = 0;
    const League& league_;
};

void addChange(Line& line, int lastRound, Changes& changes) {
    const std::string kind = line.word();
    if (kind == "strength") {
        const int team = line.team();
        changes.effects.push_back(line.effect(team, 1, lastRound));
    } else if (kind == "injury") {
        const int team = line.team();
        const int from = line.whole("the first round", 1, lastRound);
        const int to = line.whole("the last round", from, lastRound);
        changes.effects.push_back(line.effect(team, from, to));
    } else if (kind == "rest") {
        const int team = line.team();
        const int from = line.whole("the first round", 1, lastRound);
        const int to = line.whole("the last round", from, lastRound);
        changes.rest.push_back({team, from, to, line.whole("rest days", 2, 14)});
    } else if (kind == "pressure") {
        const int team = line.team();
        changes.pressure.push_back({team, line.decimal("pressure", 0, 1, "0 to 1")});
    } else if (kind == "result") {
        const int home = line.team(), away = line.team();
        if (home == away) throw std::runtime_error("a team cannot play itself");
        const int homeGoals = line.whole("home goals", 0, 30), awayGoals = line.whole("away goals", 0, 30);
        changes.results.push_back({home, away, homeGoals, awayGoals});
    } else if (kind == "points") {
        const int team = line.team();
        changes.points.push_back({team, line.whole("points", -100, 100)});
    } else if (kind == "places") {
        const int teamCount = lastRound / 2 + 1;
        Places& p = changes.places;
        p.championsLeague = line.whole("Champions League places", 0, teamCount);
        p.europaLeague = line.whole("Europa League places", 0, teamCount);
        p.conferenceLeague = line.whole("Conference League places", 0, teamCount);
        p.relegated = line.whole("relegation places", 0, teamCount);
        if (p.championsLeague + p.europaLeague + p.conferenceLeague + p.relegated > teamCount)
            throw std::runtime_error("there are more places than teams");
    } else {
        throw std::runtime_error("unknown change '" + kind +
                                 "', use strength, injury, rest, pressure, result, points or places");
    }
    line.finish();
}

}  // namespace

Changes readChanges(std::istream& in, const std::string& name, const League& league) {
    const int lastRound = 2 * (static_cast<int>(league.teams.size()) - 1);
    Changes changes;
    std::string text;
    int lineNumber = 0;
    while (nextLine(in, text, lineNumber)) {
        text = trim(text);
        if (text.empty() || text.front() == '#') continue;
        try {
            Line line(text, league);
            addChange(line, lastRound, changes);
        } catch (const std::runtime_error& e) {
            throw std::runtime_error(name + ":" + std::to_string(lineNumber) + ": " + e.what());
        }
    }
    return changes;
}

Changes loadChanges(const std::string& path, const League& league) {
    std::ifstream file(path);
    if (!file) throw std::runtime_error("cannot open " + path);
    return readChanges(file, path, league);
}
