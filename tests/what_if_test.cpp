// How each kind of change affects the simulation.
#include "simulator.hpp"
#include <gtest/gtest.h>

namespace {
const League league{{{"A", 1.2, 0.8}, {"B", 1, 1}, {"C", 1, 1}, {"D", 0.8, 1.2}}, 1.5, 1.2};
const std::vector<Match> schedule = makeSchedule(4);

// Checks how much team 0's own attack and defense moved in every round.
void expectFactors(const Changes& changes, int from, int to, double attack, double defense) {
    const auto before = prepare(league, schedule, {}), after = prepare(league, schedule, changes);
    for (std::size_t i = 0; i < schedule.size(); ++i) {
        const Match& m = schedule[i];
        const bool active = m.round >= from && m.round <= to && (m.home == 0 || m.away == 0);
        const double own = active ? attack : 1, conceded = active ? defense : 1;
        EXPECT_NEAR(after[i].homeGoals, before[i].homeGoals * (m.home == 0 ? own : conceded), 1e-12);
        EXPECT_NEAR(after[i].awayGoals, before[i].awayGoals * (m.home == 0 ? conceded : own), 1e-12);
    }
}
}  // namespace

TEST(WhatIf, EffectsApplyOnlyInTheirRoundsAndStack) {
    expectFactors({.effects = {{0, 2, 4, 0.85, 1.1}}}, 2, 4, 0.85, 1.1);
    expectFactors({.effects = {{0, 1, 6, 0.9, 1}, {0, 1, 6, 0.5, 1}}}, 1, 6, 0.45, 1);
}

TEST(WhatIf, FatigueFollowsTheTable) {
    expectFactors({.rest = {{0, 2, 3, 14}}}, 2, 3, 1, 1);
    expectFactors({.rest = {{0, 2, 3, 5}}}, 2, 3, 1, 1);
    expectFactors({.rest = {{0, 2, 3, 4}}}, 2, 3, 0.97, 1.03);
    expectFactors({.rest = {{0, 2, 3, 3}}}, 2, 3, 0.93, 1.07);
    expectFactors({.rest = {{0, 2, 3, 2}}}, 2, 3, 0.75, 1.25);
    expectFactors({.rest = {{0, 2, 3, 2}, {0, 2, 3, 3}}}, 2, 3, 0.93, 1.07);  // the later line wins
}

TEST(WhatIf, SetResultsAlwaysHappen) {
    Changes c;
    for (const Match& m : schedule) c.results.push_back({m.home, m.away, m.home == 3 ? 2 : 0, m.away == 3 ? 2 : 0});
    const auto o = simulate(league, schedule, 50, 1, c);
    EXPECT_EQ(o[3].averagePoints, 18);
    EXPECT_EQ(oddsOfFinishing(o[3], 1, 1), 1);
    EXPECT_EQ(o[0].averagePoints, 4);
}

TEST(WhatIf, SettingOneResultLeavesOtherMatchesAlone) {
    const auto before = simulate(league, schedule, 2000, 1);
    const auto after = simulate(league, schedule, 2000, 1, {.results = {{0, 1, 0, 1}}});
    EXPECT_LT(after[0].averagePoints, before[0].averagePoints);
    EXPECT_GT(after[1].averagePoints, before[1].averagePoints);
    EXPECT_EQ(after[2].averagePoints, before[2].averagePoints);
    EXPECT_EQ(after[3].averagePoints, before[3].averagePoints);
}

TEST(WhatIf, UncertaintyIsTheSameBeforeAndAfter) {
    League unsure = league;
    unsure.uncertainty = 0.2;
    const auto before = simulate(unsure, schedule, 500, 1);
    const auto after = simulate(unsure, schedule, 500, 1, {.results = {{0, 1, 0, 1}}});
    EXPECT_EQ(after[2].averagePoints, before[2].averagePoints);
    EXPECT_EQ(after[3].averagePoints, before[3].averagePoints);
}

TEST(WhatIf, PointsChangesAddUp) {
    const auto before = simulate(league, schedule, 500, 1);
    const auto after = simulate(league, schedule, 500, 1, {.points = {{0, -6}, {0, 2}}});
    EXPECT_NEAR(after[0].averagePoints, before[0].averagePoints - 4, 1e-9);
    EXPECT_LT(oddsOfFinishing(after[0], 1, 1), oddsOfFinishing(before[0], 1, 1));
}

TEST(WhatIf, ExpectedResultComparesTheTeams) {
    EXPECT_NEAR(expectedResult(1.4, 1.4), 0, 1e-12);
    EXPECT_NEAR(expectedResult(1, 0), 0.632121, 1e-6);  // wins unless it scores 0
    EXPECT_NEAR(expectedResult(2, 0.7), -expectedResult(0.7, 2), 1e-12);
    EXPECT_GT(expectedResult(3, 0.5), 0.8);
    EXPECT_NEAR(expectedResult(200, 1), 1, 1e-9);  // extreme changes stay sensible
}

TEST(WhatIf, FormFollowsSurprisesNotResults) {
    EXPECT_DOUBLE_EQ(nextForm(0, 2, 1, 0), 0.2);       // even match, won
    EXPECT_DOUBLE_EQ(nextForm(0.5, 1, 1, 0), 0.4);     // even match, drawn
    EXPECT_NEAR(nextForm(0, 2, 0, 0.75), 0.05, 1e-12);   // favorite wins: small gain
    EXPECT_NEAR(nextForm(0, 0, 1, 0.75), -0.35, 1e-12);  // favorite loses: big drop
    EXPECT_NEAR(nextForm(0, 1, 0, -0.75), 0.35, 1e-12);  // underdog wins: big lift
    double form = 0;
    for (int i = 0; i < 200; ++i) form = nextForm(form, 0, 1, 0.9);
    EXPECT_EQ(form, -1);  // never goes past the limit
}

TEST(WhatIf, PressureDoesNotSimplyRewardStrongTeams) {
    const auto before = simulate(league, schedule, 20000, 1);
    for (int team : {0, 3}) {  // the strongest and the weakest
        const auto after = simulate(league, schedule, 20000, 1, {.pressure = {{team, 1.0}}});
        EXPECT_NEAR(after[team].averagePoints, before[team].averagePoints, 0.05);
    }
}

TEST(WhatIf, PressureTurnsStreaksIntoMomentum) {
    // Fix team 0's first three matches, then compare its other three.
    const auto pointsWith = [&](bool winning, double pressure) {
        Changes c{.pressure = {{0, pressure}}};
        for (const Match& m : schedule)
            if (m.round <= 3 && (m.home == 0 || m.away == 0))
                c.results.push_back({m.home, m.away, (m.home == 0) == winning ? 1 : 0, (m.away == 0) == winning ? 1 : 0});
        return simulate(league, schedule, 20000, 1, c)[0].averagePoints;
    };
    EXPECT_GT(pointsWith(true, 1), pointsWith(true, 0) + 0.05);
    EXPECT_LT(pointsWith(false, 1), pointsWith(false, 0) - 0.05);
}

TEST(WhatIf, ZeroPressureChangesNothing) {
    const auto before = simulate(league, schedule, 500, 1);
    const auto after = simulate(league, schedule, 500, 1, {.pressure = {{0, 0.0}}});
    for (int t = 0; t < 4; ++t) EXPECT_EQ(before[t].positionOdds, after[t].positionOdds);
}
