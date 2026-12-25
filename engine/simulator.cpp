#include "simulator.hpp"

#include "random.hpp"
#include "table.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <future>
#include <numbers>
#include <stdexcept>

namespace {

// These are assumptions chosen for the game, not measured from real matches.
constexpr int normalRest = 7;             // days between matches
constexpr double formMemory = 0.8;        // how much old form survives each match
constexpr double maxPressureSwing = 0.15; // the most that form can move a team

constexpr int maxGoals = 30;  // the most one team can score in a match

struct Multipliers {
    double attack = 1, defense = 1;
};

Multipliers fatigue(int restDays) {
    if (restDays >= 5) return {1, 1};
    if (restDays == 4) return {0.97, 1.03};
    if (restDays == 3) return {0.93, 1.07};
    return {0.75, 1.25};
}

// exp(-x), several times faster than std::exp for the sizes goals use. Splits x
// into a step, looked up in a table, and a tiny rest, worked out with a short sum.
double expNegative(double x) {
    constexpr int stepsPerOne = 64, largest = 16;
    static const auto table = [] {
        std::array<double, stepsPerOne * largest> t{};
        for (std::size_t i = 0; i < t.size(); ++i) t[i] = std::exp(-static_cast<double>(i) / stepsPerOne);
        return t;
    }();
    if (!(x >= 0 && x < largest)) return std::exp(-x);
    const int step = static_cast<int>(x * stepsPerOne);
    const double rest = x - static_cast<double>(step) / stepsPerOne;
    return table[step] * (1 - rest * (1 - rest / 2 * (1 - rest / 3 * (1 - rest / 4 * (1 - rest / 5)))));
}

// 1/1, 1/2, 1/3... because multiplying is faster than dividing.
constexpr auto oneOver = [] {
    std::array<double, maxGoals + 1> t{};
    for (int i = 1; i <= maxGoals; ++i) t[i] = 1.0 / i;
    return t;
}();

// Random attack and defense multipliers that average 1. Always uses two random numbers.
Multipliers randomStrength(double uncertainty, Random& random) {
    // The Box-Muller method: turns two even random numbers into two bell-curve ones.
    const double size = std::sqrt(-2 * std::log(1 - random.uniform()));
    const double angle = 2 * std::numbers::pi * random.uniform();
    const double correction = uncertainty * uncertainty / 2;
    return {std::exp(uncertainty * size * std::cos(angle) - correction),
            std::exp(uncertainty * size * std::sin(angle) - correction)};
}

// The chance of scoring exactly 0, 1, 2... goals.
std::array<double, maxGoals + 1> goalChances(double mean) {
    std::array<double, maxGoals + 1> chances{};
    double chance = std::exp(-mean), total = 0;
    for (int goals = 0; goals < maxGoals; ++goals) {
        chances[goals] = chance;
        total += chance;
        chance *= mean / (goals + 1);
    }
    chances[maxGoals] = 1 - total;  // anything higher counts as the maximum
    return chances;
}

}  // namespace

std::vector<Fixture> prepare(const League& league, const std::vector<Match>& schedule, const Changes& changes) {
    const int teamCount = static_cast<int>(league.teams.size());
    int rounds = 0;
    for (const Match& m : schedule) {
        if (m.home < 0 || m.away < 0 || m.home >= teamCount || m.away >= teamCount)
            throw std::invalid_argument("the schedule has a team that is not in the league");
        rounds = std::max(rounds, m.round);
    }

    // One slot for every team in every round.
    const auto slot = [&](int team, int round) { return team * (rounds + 1) + round; };
    std::vector<int> restDays(slot(teamCount, 0), normalRest);
    for (const RestChange& r : changes.rest)
        for (int round = r.fromRound; round <= r.toRound; ++round) restDays[slot(r.team, round)] = r.days;

    std::vector<Multipliers> multipliers(restDays.size());
    std::transform(restDays.begin(), restDays.end(), multipliers.begin(), fatigue);
    for (const Effect& e : changes.effects)
        for (int round = e.fromRound; round <= e.toRound; ++round) {
            multipliers[slot(e.team, round)].attack *= e.attackMult;
            multipliers[slot(e.team, round)].defense *= e.defenseMult;
        }

    std::vector<Fixture> fixtures;
    fixtures.reserve(schedule.size());
    for (const Match& m : schedule) {
        const Team &home = league.teams[m.home], &away = league.teams[m.away];
        const Multipliers &h = multipliers[slot(m.home, m.round)], &a = multipliers[slot(m.away, m.round)];
        Fixture fixture{m.home, m.away,
                        league.homeAverage * home.attack * h.attack * away.defense * a.defense,
                        league.awayAverage * away.attack * a.attack * home.defense * h.defense, 0};
        fixture.homeExpected = expectedResult(fixture.homeGoals, fixture.awayGoals);
        for (const SetResult& r : changes.results)
            if (r.home == m.home && r.away == m.away) {
                fixture.isSet = true;
                fixture.setHomeGoals = r.homeGoals;
                fixture.setAwayGoals = r.awayGoals;
            }
        fixtures.push_back(fixture);
    }
    return fixtures;
}

int poisson(double mean, double u) {
    double chance = expNegative(mean);  // of exactly 0 goals
    double total = chance;              // of `goals` or fewer
    int goals = 0;
    while (u >= total && goals < maxGoals) {
        ++goals;
        chance *= mean * oneOver[goals];
        total += chance;
    }
    return goals;
}

Forecast forecast(double meanGoalsFor, double meanGoalsAgainst) {
    const auto scored = goalChances(meanGoalsFor), conceded = goalChances(meanGoalsAgainst);
    Forecast f{0, 0, 0};
    for (int us = 0; us <= maxGoals; ++us)
        for (int them = 0; them <= maxGoals; ++them)
            (us > them ? f.win : us == them ? f.draw : f.loss) += scored[us] * conceded[them];
    return f;
}

double expectedResult(double meanGoalsFor, double meanGoalsAgainst) {
    const Forecast f = forecast(meanGoalsFor, meanGoalsAgainst);
    return f.win - f.loss;
}

double nextForm(double form, int goalsFor, int goalsAgainst, double expected) {
    const int result = (goalsFor > goalsAgainst) - (goalsFor < goalsAgainst);  // 1, 0 or -1
    return std::clamp(formMemory * form + (1 - formMemory) * (result - expected), -1.0, 1.0);
}

namespace {

using Counts = std::vector<long long>;

// Stage 2: plays seasons from `first` up to, not including, `last`. Calls
// `matchOver(table, random, homeGoals, awayGoals)` after each match and
// `seasonOver(table, random)` after each season. Nothing in this loop allocates memory.
template <typename SeasonOver, typename MatchOver>
void playSeasons(const League& league, const std::vector<Fixture>& fixtures, int first, int last, std::uint64_t seed,
                 const Changes& changes, SeasonOver seasonOver, MatchOver matchOver) {
    const std::size_t teamCount = league.teams.size();
    std::vector<double> pressure(teamCount);
    for (const Pressure& p : changes.pressure) pressure[p.team] = maxPressureSwing * p.level;

    Table table(static_cast<int>(teamCount));
    std::vector<double> form(teamCount);
    std::vector<Multipliers> strength(teamCount);

    for (int season = first; season < last; ++season) {
        Random random(seed, season);
        table.clear();
        std::fill(form.begin(), form.end(), 0.0);
        for (Multipliers& s : strength) s = randomStrength(league.uncertainty, random);
        for (const PointsChange& p : changes.points) table.addPoints(p.team, p.points);

        for (const Fixture& f : fixtures) {
            // Good form lifts a team's attack and lowers what it concedes.
            const double homeLift = pressure[f.home] * form[f.home];
            const double awayLift = pressure[f.away] * form[f.away];
            const double homeMean =
                f.homeGoals * strength[f.home].attack * strength[f.away].defense * (1 + homeLift) * (1 - awayLift);
            const double awayMean =
                f.awayGoals * strength[f.away].attack * strength[f.home].defense * (1 + awayLift) * (1 - homeLift);
            // Always drawn, even for set results, so every other match keeps its luck.
            int homeGoals = poisson(homeMean, random.uniform());
            int awayGoals = poisson(awayMean, random.uniform());
            if (f.isSet) {
                homeGoals = f.setHomeGoals;
                awayGoals = f.setAwayGoals;
            }
            table.addResult(f.home, f.away, homeGoals, awayGoals);
            form[f.home] = nextForm(form[f.home], homeGoals, awayGoals, f.homeExpected);
            form[f.away] = nextForm(form[f.away], awayGoals, homeGoals, -f.homeExpected);
            matchOver(table, random, homeGoals, awayGoals);
        }
        seasonOver(table, random);
    }
}

// Shares the seasons between threads. Each thread fills its own counts, so they
// never wait for each other, and the counts are added up at the end.
template <typename SeasonOver>
Counts countSeasons(const League& league, const std::vector<Match>& schedule, int seasons, std::uint64_t seed,
                    const Changes& changes, int threads, std::size_t countsNeeded, SeasonOver seasonOver) {
    if (seasons < 1) throw std::invalid_argument("simulate at least 1 season");
    if (threads < 1) throw std::invalid_argument("use at least 1 thread");
    threads = std::min(threads, seasons);

    const std::vector<Fixture> fixtures = prepare(league, schedule, changes);
    const auto playPart = [&](int part) {
        const auto start = [&](int p) { return static_cast<int>(static_cast<long long>(seasons) * p / threads); };
        Counts counts(countsNeeded);
        playSeasons(league, fixtures, start(part), start(part + 1), seed, changes,
                    [&](Table& table, Random& random) { seasonOver(counts, table, random); },
                    [](Table&, const Random&, int, int) {});
        return counts;
    };

    std::vector<std::future<Counts>> others;
    for (int part = 1; part < threads; ++part) others.push_back(std::async(std::launch::async, playPart, part));
    Counts total = playPart(0);  // this thread does its share too
    for (auto& other : others) {
        const Counts counts = other.get();
        for (std::size_t i = 0; i < total.size(); ++i) total[i] += counts[i];
    }
    return total;
}

}  // namespace

std::vector<Outcome> simulate(const League& league, const std::vector<Match>& schedule, int seasons,
                              std::uint64_t seed, const Changes& changes, int threads) {
    const std::size_t teamCount = league.teams.size();
    // Each team's counts sit together: one per finishing position, then its
    // total points, then its total squared points.
    const std::size_t perTeam = teamCount + 2;

    const Counts counts = countSeasons(
        league, schedule, seasons, seed, changes, threads, teamCount * perTeam,
        [&](Counts& c, Table& table, Random& random) {
            const std::vector<int>& order = table.rank(random);
            for (std::size_t position = 0; position < teamCount; ++position) {
                const int team = order[position];
                const long long earned = table.points(team);
                ++c[team * perTeam + position];
                c[team * perTeam + teamCount] += earned;
                c[team * perTeam + teamCount + 1] += earned * earned;
            }
        });

    std::vector<Outcome> outcomes(teamCount);
    for (std::size_t team = 0; team < teamCount; ++team) {
        const long long* mine = &counts[team * perTeam];
        const double average = static_cast<double>(mine[teamCount]) / seasons;
        outcomes[team].averagePoints = average;
        outcomes[team].pointsSpread =
            std::sqrt(std::max(0.0, static_cast<double>(mine[teamCount + 1]) / seasons - average * average));
        for (std::size_t position = 0; position < teamCount; ++position)
            outcomes[team].positionOdds.push_back(static_cast<double>(mine[position]) / seasons);
    }
    return outcomes;
}

std::vector<PlayedRound> replay(const League& league, const std::vector<Match>& schedule, std::uint64_t seed,
                                int season, const Changes& changes) {
    if (season < 0) throw std::invalid_argument("seasons are numbered from 0");
    std::vector<PlayedRound> rounds;
    std::vector<int> streaks(league.teams.size());
    std::size_t played = 0;

    // Another win makes a winning run longer; anything else starts again.
    const auto extend = [](int& streak, int result) {
        streak = result != 0 && streak * result > 0 ? streak + result : result;
    };
    // Takes a copy of `random`, so ranking the table never changes the season's luck.
    const auto matchOver = [&](Table& table, Random random, int homeGoals, int awayGoals) {
        const Match& m = schedule[played++];
        if (played == 1 || schedule[played - 2].round != m.round) rounds.emplace_back();
        PlayedRound& round = rounds.back();
        round.matches.push_back({m, homeGoals, awayGoals});
        const int result = (homeGoals > awayGoals) - (homeGoals < awayGoals);
        extend(streaks[m.home], result);
        extend(streaks[m.away], -result);
        if (played < schedule.size() && schedule[played].round == m.round) return;
        for (const int team : table.rank(random))
            round.table.push_back({team, table.points(team), table.goalDifference(team), streaks[team]});
    };
    playSeasons(league, prepare(league, schedule, changes), season, season + 1, seed, changes,
                [](Table&, Random&) {}, matchOver);
    return rounds;
}

std::vector<MatchImpact> matchImpacts(const League& league, const std::vector<Match>& schedule, int seasons,
                                      std::uint64_t seed, const Changes& changes, int team, int first, int last,
                                      int threads) {
    const int teamCount = static_cast<int>(league.teams.size());
    if (team < 0 || team >= teamCount) throw std::out_of_range("no such team");
    if (first < 1 || last < first || last > teamCount) throw std::out_of_range("no such finishing position");

    // Seasons in which the goal was reached: three counts for each match.
    const auto seasonOver = [&](Counts& reached, Table& table, Random& random) {
        for (std::size_t i = 0; i < schedule.size(); ++i) {
            const Match& m = schedule[i];
            const Table::Score real = table.score(m.home, m.away);
            const auto reachedAfter = [&](int homeGoals, int awayGoals) {
                table.replaceResult(m.home, m.away, homeGoals, awayGoals);
                const int position = table.position(team, random);
                return position >= first && position <= last;
            };
            reached[3 * i] += reachedAfter(1, 0);
            reached[3 * i + 1] += reachedAfter(1, 1);
            reached[3 * i + 2] += reachedAfter(0, 1);
            table.replaceResult(m.home, m.away, real.home, real.away);
        }
    };
    const Counts reached =
        countSeasons(league, schedule, seasons, seed, changes, threads, 3 * schedule.size(), seasonOver);

    std::vector<MatchImpact> impacts;
    for (std::size_t i = 0; i < schedule.size(); ++i)
        impacts.push_back({schedule[i], static_cast<double>(reached[3 * i]) / seasons,
                           static_cast<double>(reached[3 * i + 1]) / seasons,
                           static_cast<double>(reached[3 * i + 2]) / seasons});
    std::stable_sort(impacts.begin(), impacts.end(),
                     [](const MatchImpact& a, const MatchImpact& b) { return a.swing() > b.swing(); });
    return impacts;
}

double oddsOfFinishing(const Outcome& outcome, int first, int last) {
    if (first < 1 || last < first || last > static_cast<int>(outcome.positionOdds.size()))
        throw std::out_of_range("no such finishing position");
    double odds = 0;
    for (int position = first; position <= last; ++position) odds += outcome.positionOdds[position - 1];
    return odds;
}
