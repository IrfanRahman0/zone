#include "changes.hpp"
#include "results.hpp"
#include "schedule.hpp"
#include "simulator.hpp"
#include "strength.hpp"
#include "text.hpp"

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <exception>
#include <numeric>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>

namespace {

template <typename Number>
Number wholeNumber(const std::string& text, const std::string& what) {
    Number value{};
    if (!parseNumber(text, value)) throw std::invalid_argument(what + " must be a whole number, not '" + text + "'");
    return value;
}

// Team numbers, most average points first.
std::vector<int> byPoints(const std::vector<Outcome>& outcomes) {
    std::vector<int> order(outcomes.size());
    std::iota(order.begin(), order.end(), 0);
    std::sort(order.begin(), order.end(),
              [&](int a, int b) { return outcomes[a].averagePoints > outcomes[b].averagePoints; });
    return order;
}

struct Odds {
    double title, champions, europa, conference, down;
};

Odds percentages(const Outcome& o, const Places& places) {
    const auto odds = [&](int first, int count) {
        return count == 0 ? 0 : 100 * oddsOfFinishing(o, first, first + count - 1);
    };
    const int last = static_cast<int>(o.positionOdds.size());
    const int europa = places.championsLeague + 1, conference = europa + places.europaLeague;
    return {odds(1, 1), odds(1, places.championsLeague), odds(europa, places.europaLeague),
            odds(conference, places.conferenceLeague), odds(last - places.relegated + 1, places.relegated)};
}

void printOdds(const League& league, const std::vector<Outcome>& outcomes, const Places& places) {
    std::printf("%-16s %6s %7s %6s | %6s %7s %7s %7s %7s\n", "Team", "Attack", "Defense", "Points", "Title", "UCL",
                "UEL", "UECL", "Down");
    for (const int t : byPoints(outcomes)) {
        const Team& team = league.teams[t];
        const Odds o = percentages(outcomes[t], places);
        std::printf("%-16s %6.2f %7.2f %6.1f | %5.1f%% %6.1f%% %6.1f%% %6.1f%% %6.1f%%\n", team.name.c_str(), team.attack,
                    team.defense, outcomes[t].averagePoints, o.title, o.champions, o.europa, o.conference, o.down);
    }
}

void printBeforeAfter(const League& league, const std::vector<Outcome>& before, const std::vector<Outcome>& after,
                      const Places& places) {
    std::printf("%-16s %-14s | %-16s %-16s %-16s %-16s %s\n", "Team", "Points", "Title %", "UCL %", "UEL %", "UECL %",
                "Down %");
    for (const int t : byPoints(after)) {
        const Odds b = percentages(before[t], places), a = percentages(after[t], places);
        std::printf("%-16s %5.1f -> %5.1f | %5.1f -> %5.1f   %5.1f -> %5.1f   %5.1f -> %5.1f   %5.1f -> %5.1f   %5.1f -> %5.1f\n",
                    league.teams[t].name.c_str(), before[t].averagePoints, after[t].averagePoints, b.title, a.title,
                    b.champions, a.champions, b.europa, a.europa, b.conference, a.conference, b.down, a.down);
    }
}

struct Goal {
    std::string description;
    int first, last;  // finishing positions
};

Goal parseGoal(const std::string& name, const Places& p, int teamCount) {
    const int europe = p.championsLeague + p.europaLeague + p.conferenceLeague;
    if (name == "title") return {"winning the title", 1, 1};
    if (name == "ucl" && p.championsLeague > 0) return {"reaching the Champions League", 1, p.championsLeague};
    if (name == "europe" && europe > 0) return {"reaching any European place", 1, europe};
    if (name == "down" && p.relegated > 0) return {"being relegated", teamCount - p.relegated + 1, teamCount};
    throw std::invalid_argument("the goal must be title, ucl, europe or down, and have at least 1 place");
}

void printImpacts(const League& league, const std::vector<MatchImpact>& impacts, int team, bool ownMatches) {
    constexpr int shown = 8;
    std::printf("%5s  %-34s %8s %8s %8s %8s\n", "Round", "Match (home first)", "Home win", "Draw", "Away win", "Swing");
    int count = 0;
    for (const MatchImpact& i : impacts) {
        if ((i.match.home == team || i.match.away == team) != ownMatches) continue;
        if (count++ == shown) break;
        const std::string match = league.teams[i.match.home].name + " v " + league.teams[i.match.away].name;
        std::printf("%5d  %-34s %7.1f%% %7.1f%% %7.1f%% %8.1f\n", i.match.round, match.c_str(), 100 * i.homeWin,
                    100 * i.draw, 100 * i.awayWin, 100 * i.swing());
    }
}

void run(std::vector<std::string> args) {
    const std::string usage =
        "usage: season-sim [--changes file] [--matters team title|ucl|europe|down] [data folder] [seasons] [seed]";
    std::string changesFile, mattersTeam, mattersGoal;
    while (!args.empty() && args[0].starts_with("--")) {
        const std::size_t used = args[0] == "--matters" ? 3 : 2;
        if (args.size() < used) throw std::invalid_argument(usage);
        if (args[0] == "--changes") {
            changesFile = args[1];
        } else if (args[0] == "--matters") {
            mattersTeam = args[1];
            mattersGoal = args[2];
        } else {
            throw std::invalid_argument(usage);
        }
        args.erase(args.begin(), args.begin() + used);
    }
    if (args.size() > 3) throw std::invalid_argument(usage);
    const std::string data = args.size() > 0 ? args[0] : "data";
    const int seasons = args.size() > 1 ? wholeNumber<int>(args[1], "seasons") : 10000;
    const auto seed = args.size() > 2 ? wholeNumber<std::uint64_t>(args[2], "seed") : 1;

    const League league = rateTeams(loadResults(data + "/premier-league-2026-27.csv"),
                                    loadResults(data + "/premier-league-2025-26.csv"),
                                    loadResults(data + "/championship-2025-26.csv"));
    const Changes changes = changesFile.empty() ? Changes{} : loadChanges(changesFile, league);
    const auto schedule = makeSchedule(static_cast<int>(league.teams.size()));

    const int threads = std::max(1, static_cast<int>(std::thread::hardware_concurrency()));

    if (!mattersTeam.empty()) {
        const auto found = std::find_if(league.teams.begin(), league.teams.end(),
                                        [&](const Team& t) { return t.name == mattersTeam; });
        if (found == league.teams.end())
            throw std::invalid_argument("unknown team '" + mattersTeam + "', names must match the table exactly");
        const int team = static_cast<int>(found - league.teams.begin());
        const Goal goal = parseGoal(mattersGoal, changes.places, static_cast<int>(league.teams.size()));
        const auto impacts = matchImpacts(league, schedule, seasons, seed, changes, team, goal.first, goal.last, threads);
        const auto now = simulate(league, schedule, seasons, seed, changes, threads);

        std::printf("%s's chance of %s: %.1f%%\n", mattersTeam.c_str(), goal.description.c_str(),
                    100 * oddsOfFinishing(now[team], goal.first, goal.last));
        std::printf("Below: that chance after each result. Swing is the gap between the best and worst.\n");
        std::printf("\nTheir own matches\n");
        printImpacts(league, impacts, team, true);
        std::printf("\nOther teams' matches\n");
        printImpacts(league, impacts, team, false);
        if (!changes.pressure.empty())
            std::printf("\nMomentum caused by a swapped result is not followed into later matches.\n");
        return;
    }

    const auto before = simulate(league, schedule, seasons, seed, {}, threads);

    std::printf("%d simulated seasons, seed %llu\n", seasons, static_cast<unsigned long long>(seed));
    if (changesFile.empty()) {
        std::printf("\n");
        printOdds(league, before, changes.places);
    } else {
        std::printf("%zu changes from %s\n\n", changes.size(), changesFile.c_str());
        printBeforeAfter(league, before, simulate(league, schedule, seasons, seed, changes, threads),
                         changes.places);
    }
    const Places& p = changes.places;
    std::printf("\nPlaces: %d Champions League (UCL), %d Europa League (UEL), %d Conference League (UECL), %d relegated.\n",
                p.championsLeague, p.europaLeague, p.conferenceLeague, p.relegated);
    if (!changes.rest.empty() || !changes.pressure.empty())
        std::printf("Fatigue and pressure strengths are assumptions, not measured from real matches.\n");
}

}  // namespace

int main(int argc, char** argv) {
    try {
        run({argv + 1, argv + argc});
    } catch (const std::exception& e) {
        std::fprintf(stderr, "Error: %s\n", e.what());
        return 1;
    }
}
