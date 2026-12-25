#include "simulator.hpp"
#include <gtest/gtest.h>
#include <stdexcept>

namespace {
const League league{{{"A", 1.2, 0.8}, {"B", 1, 1}, {"C", 1, 1}, {"D", 0.8, 1.2}}, 1.5, 1.2, 0.16};
const std::vector<Match> schedule = makeSchedule(4);
}  // namespace

TEST(MatchImpact, GivesTheSameOddsAsSettingEachResultAndRerunning) {
    const Changes changes{.points = {{0, -3}}};
    const auto impacts = matchImpacts(league, schedule, 400, 1, changes, 0, 1, 2);
    ASSERT_EQ(impacts.size(), schedule.size());
    for (const MatchImpact& impact : impacts) {
        const auto rerun = [&](int homeGoals, int awayGoals) {
            Changes set = changes;
            set.results.push_back({impact.match.home, impact.match.away, homeGoals, awayGoals});
            return oddsOfFinishing(simulate(league, schedule, 400, 1, set)[0], 1, 2);
        };
        EXPECT_NEAR(impact.homeWin, rerun(1, 0), 1e-12);
        EXPECT_NEAR(impact.draw, rerun(1, 1), 1e-12);
        EXPECT_NEAR(impact.awayWin, rerun(0, 1), 1e-12);
    }
}

TEST(MatchImpact, BiggestSwingFirstAndWinningHelps) {
    const auto impacts = matchImpacts(league, schedule, 2000, 1, {}, 0, 1, 1);
    for (std::size_t i = 1; i < impacts.size(); ++i) EXPECT_GE(impacts[i - 1].swing(), impacts[i].swing());
    for (const MatchImpact& i : impacts) {
        if (i.match.home == 0) EXPECT_GT(i.homeWin, i.awayWin);
        if (i.match.away == 0) EXPECT_GT(i.awayWin, i.homeWin);
    }
}

TEST(MatchImpact, RejectsBadInput) {
    EXPECT_THROW(matchImpacts(league, schedule, 10, 1, {}, 4, 1, 1), std::out_of_range);
    EXPECT_THROW(matchImpacts(league, schedule, 10, 1, {}, 0, 0, 1), std::out_of_range);
    EXPECT_THROW(matchImpacts(league, schedule, 10, 1, {}, 0, 1, 5), std::out_of_range);
    EXPECT_THROW(matchImpacts(league, schedule, 0, 1, {}, 0, 1, 1), std::invalid_argument);
}
