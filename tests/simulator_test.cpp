#include "random.hpp"
#include "simulator.hpp"
#include <cmath>
#include <gtest/gtest.h>
#include <stdexcept>

namespace {
League league(int teamCount) {
    League l{{}, 1.5, 1.2};
    for (int i = 0; i < teamCount; ++i) l.teams.push_back({"Team " + std::to_string(i), 1.0, 1.0});
    return l;
}
}  // namespace

TEST(Poisson, MatchesKnownValues) {
    // With a mean of 1: P(0) = 0.3679, P(0 or 1) = 0.7358.
    EXPECT_EQ(poisson(1.0, 0.0), 0);
    EXPECT_EQ(poisson(1.0, 0.3678), 0);
    EXPECT_EQ(poisson(1.0, 0.3680), 1);
    EXPECT_EQ(poisson(1.0, 0.7359), 2);
    EXPECT_EQ(poisson(0.0, 0.999), 0);
}

TEST(Poisson, MatchesTheTextbookFormula) {
    Random random(11, 0);
    for (int i = 0; i < 200000; ++i) {
        const double mean = i % 1000 == 0 ? 40 * random.uniform() : 6 * random.uniform(), u = random.uniform();
        double chance = std::exp(-mean), total = chance;
        int goals = 0;
        while (u >= total && goals < 30) {
            chance *= mean / ++goals;
            total += chance;
        }
        ASSERT_EQ(poisson(mean, u), goals) << mean << " " << u;
    }
}

TEST(Poisson, AverageAndSpreadMatchTheMean) {
    for (const double mean : {0.3, 1.5, 4.0}) {
        Random random(7, 0);
        const int n = 200000;
        double sum = 0, squares = 0;
        for (int i = 0; i < n; ++i) {
            const double goals = poisson(mean, random.uniform());
            sum += goals;
            squares += goals * goals;
        }
        const double average = sum / n;
        EXPECT_NEAR(average, mean, 0.03);
        EXPECT_NEAR(squares / n - average * average, mean, 0.08);
    }
}

TEST(Simulator, OddsAddUpForEveryTeamAndPosition) {
    const auto outcomes = simulate(league(20), makeSchedule(20), 500, 1);
    ASSERT_EQ(outcomes.size(), 20u);
    for (const Outcome& o : outcomes) EXPECT_NEAR(oddsOfFinishing(o, 1, 20), 1.0, 1e-9);
    for (int position = 1; position <= 20; ++position) {
        double total = 0;
        for (const Outcome& o : outcomes) total += oddsOfFinishing(o, position, position);
        EXPECT_NEAR(total, 1.0, 1e-9);
    }
}

TEST(Simulator, SameSeedRepeatsAndNewSeedDiffers) {
    const auto l = league(6);
    const auto s = makeSchedule(6);
    const auto a = simulate(l, s, 300, 5), b = simulate(l, s, 300, 5), c = simulate(l, s, 300, 6);
    bool differs = false;
    for (std::size_t t = 0; t < a.size(); ++t) {
        EXPECT_EQ(a[t].positionOdds, b[t].positionOdds);
        EXPECT_EQ(a[t].averagePoints, b[t].averagePoints);
        differs |= a[t].positionOdds != c[t].positionOdds;
    }
    EXPECT_TRUE(differs);
}

TEST(Simulator, EqualTeamsHaveEqualChances) {
    for (const Outcome& o : simulate(league(4), makeSchedule(4), 20000, 1))
        EXPECT_NEAR(oddsOfFinishing(o, 1, 1), 0.25, 0.02);
}

TEST(Simulator, AttackAndDefenseBothHelp) {
    auto l = league(4);
    l.teams[1].attack = 1.5;   // scores more
    l.teams[2].defense = 0.6;  // concedes less
    const auto o = simulate(l, makeSchedule(4), 5000, 1);
    EXPECT_GT(o[1].averagePoints, o[0].averagePoints + 1);
    EXPECT_GT(o[2].averagePoints, o[0].averagePoints + 1);
}

TEST(Simulator, RejectsBadInput) {
    EXPECT_THROW(simulate(league(4), makeSchedule(4), 0, 1), std::invalid_argument);
    EXPECT_THROW(simulate(league(4), makeSchedule(6), 10, 1), std::invalid_argument);
    EXPECT_THROW(oddsOfFinishing(Outcome{0, 0, {0.5, 0.5}}, 0, 1), std::out_of_range);
    EXPECT_THROW(oddsOfFinishing(Outcome{0, 0, {0.5, 0.5}}, 1, 3), std::out_of_range);
}

TEST(Simulator, UncertaintyWidensSeasonsButKeepsTheAverage) {
    auto l = league(20);
    l.teams[0] = {"Strong", 1.4, 0.7};
    const auto certain = simulate(l, makeSchedule(20), 5000, 1);
    l.uncertainty = 0.15;
    const auto unsure = simulate(l, makeSchedule(20), 5000, 1);
    EXPECT_GT(unsure[5].pointsSpread, certain[5].pointsSpread * 1.1);
    EXPECT_NEAR(unsure[5].averagePoints, certain[5].averagePoints, 1);
    EXPECT_LT(oddsOfFinishing(unsure[0], 1, 1), oddsOfFinishing(certain[0], 1, 1));
}

TEST(Simulator, SpreadIsTheUsualDistanceFromTheAverage) {
    // One match between equal teams that never score: always 1 point each.
    const League l{{{"A", 1, 1}, {"B", 1, 1}}, 0, 0};
    const auto o = simulate(l, {{0, 1, 1}}, 100, 1);
    EXPECT_EQ(o[0].averagePoints, 1);
    EXPECT_EQ(o[0].pointsSpread, 0);
}

TEST(Simulator, ThreadsNeverChangeTheAnswer) {
    auto l = league(6);
    l.uncertainty = 0.16;
    const auto s = makeSchedule(6);
    const Changes changes{.pressure = {{0, 1.0}}};
    const auto one = simulate(l, s, 101, 5, changes, 1);
    const auto oneImpact = matchImpacts(l, s, 101, 5, changes, 0, 1, 2, 1);
    for (const int threads : {2, 3, 16, 500}) {  // 500 is more threads than seasons
        const auto many = simulate(l, s, 101, 5, changes, threads);
        for (std::size_t t = 0; t < one.size(); ++t) {
            EXPECT_EQ(one[t].positionOdds, many[t].positionOdds);
            EXPECT_EQ(one[t].averagePoints, many[t].averagePoints);
            EXPECT_EQ(one[t].pointsSpread, many[t].pointsSpread);
        }
        const auto manyImpact = matchImpacts(l, s, 101, 5, changes, 0, 1, 2, threads);
        for (std::size_t i = 0; i < oneImpact.size(); ++i) {
            EXPECT_EQ(oneImpact[i].homeWin, manyImpact[i].homeWin);
            EXPECT_EQ(oneImpact[i].match.home, manyImpact[i].match.home);
        }
    }
    EXPECT_THROW(simulate(l, s, 10, 1, {}, 0), std::invalid_argument);
}
