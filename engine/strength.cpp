#include "strength.hpp"

#include "text.hpp"

#include <cmath>
#include <cstdio>
#include <map>
#include <set>
#include <stdexcept>

namespace {

struct Record {
    int games = 0, scored = 0, conceded = 0;
};

struct Season {
    std::map<std::string, Record> records;
    int matches = 0, homeGoals = 0, awayGoals = 0;

    double goalsPerTeam() const { return (homeGoals + awayGoals) / (2.0 * matches); }
};

Season summarize(const std::vector<Result>& results) {
    Season season;
    for (const Result& r : results) {
        Record& home = season.records[r.home];
        Record& away = season.records[r.away];
        ++home.games;
        ++away.games;
        home.scored += r.homeGoals;
        home.conceded += r.awayGoals;
        away.scored += r.awayGoals;
        away.conceded += r.homeGoals;
        ++season.matches;
        season.homeGoals += r.homeGoals;
        season.awayGoals += r.awayGoals;
    }
    return season;
}

}  // namespace

std::vector<std::string> teamsIn(const std::vector<Result>& results) {
    std::set<std::string> teams;
    for (const Result& r : results) teams.insert({r.home, r.away});
    return {teams.begin(), teams.end()};
}

League rateTeams(const std::vector<Result>& current, const std::vector<Result>& previous,
                 const std::vector<Result>& secondTier) {
    return rateTeams(teamsIn(current), current, previous, secondTier);
}

League rateTeams(const std::vector<std::string>& teams, const std::vector<Result>& current,
                 const std::vector<Result>& previous, const std::vector<Result>& secondTier,
                 const RatingSettings& settings) {
    const Season now = summarize(current), before = summarize(previous), below = summarize(secondTier);
    if (teams.empty() || now.homeGoals + now.awayGoals + before.homeGoals + before.awayGoals == 0)
        throw std::invalid_argument("rating teams needs at least one goal in this season or the last");

    League league;
    league.uncertainty = settings.uncertainty;
    const double matches = now.matches + settings.previousWeight * before.matches;
    league.homeAverage = (now.homeGoals + settings.previousWeight * before.homeGoals) / matches;
    league.awayAverage = (now.awayGoals + settings.previousWeight * before.awayGoals) / matches;

    double attackSum = 0, defenseSum = 0;
    for (const std::string& name : teams) {
        // Everyone starts with a few average games, so short records are not extreme.
        double games = settings.averageGames, attack = games, defense = games;

        const auto addSeason = [&](const Season& season, double weight, double attackScale, double defenseScale) {
            const auto found = season.records.find(name);
            if (found == season.records.end() || season.goalsPerTeam() == 0) return false;
            games += weight * found->second.games;
            attack += weight * attackScale * found->second.scored / season.goalsPerTeam();
            defense += weight * defenseScale * found->second.conceded / season.goalsPerTeam();
            return true;
        };
        addSeason(now, 1, 1, 1);
        if (!addSeason(before, settings.previousWeight, 1, 1))
            addSeason(below, settings.promotedWeight, settings.promotedAttack, settings.promotedDefense);

        league.teams.push_back({name, attack / games, defense / games});
        attackSum += league.teams.back().attack;
        defenseSum += league.teams.back().defense;
    }

    const double teamCount = static_cast<double>(league.teams.size());
    for (Team& team : league.teams) {
        team.attack *= teamCount / attackSum;
        team.defense *= teamCount / defenseSum;
    }
    return league;
}

namespace {

const std::string leagueHeader = "home_average,away_average,uncertainty", teamHeader = "team,attack,defense";

// 17 digits are enough to read back exactly the same number. std::to_chars would
// make the browser engine 125 KB bigger.
std::string exactly(double value) {
    char text[32];
    std::snprintf(text, sizeof text, "%.17g", value);
    return text;
}

}  // namespace

std::string writeLeague(const League& league) {
    std::string text = leagueHeader + "\n" + exactly(league.homeAverage) + "," + exactly(league.awayAverage) + "," +
                       exactly(league.uncertainty) + "\n" + teamHeader + "\n";
    for (const Team& team : league.teams)
        text += team.name + "," + exactly(team.attack) + "," + exactly(team.defense) + "\n";
    return text;
}

League readLeague(std::istream& in, const std::string& name) {
    League league;
    std::string line;
    int lineNumber = 0;
    const auto fail = [&](const std::string& why) {
        throw std::runtime_error(name + ":" + std::to_string(lineNumber) + ": " + why);
    };
    const auto number = [&](const std::string& text) {
        double value = 0;
        if (!parseNumber(text, value) || !std::isfinite(value) || value < 0) fail("'" + text + "' is not a valid number");
        return value;
    };
    while (nextLine(in, line, lineNumber)) {
        if (lineNumber == 1 || lineNumber == 3) {
            if (line != (lineNumber == 1 ? leagueHeader : teamHeader)) fail("unexpected header");
            continue;
        }
        if (line.empty()) continue;
        const auto fields = splitCommas(line);
        if (fields.size() != 3) fail("expected 3 columns");
        if (lineNumber == 2) {
            league.homeAverage = number(fields[0]);
            league.awayAverage = number(fields[1]);
            league.uncertainty = number(fields[2]);
        } else {
            if (fields[0].empty()) fail("missing team name");
            league.teams.push_back({fields[0], number(fields[1]), number(fields[2])});
        }
    }
    if (league.teams.size() < 2) fail("expected at least 2 teams");
    return league;
}
