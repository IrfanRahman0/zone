#include "schedule.hpp"
#include <gtest/gtest.h>
#include <set>
#include <stdexcept>

TEST(Schedule, EveryPairMeetsHomeAndAwayOncePerRound) {
    for (const int n : {4, 20, 24}) {
        const auto schedule = makeSchedule(n);
        ASSERT_EQ(schedule.size(), static_cast<std::size_t>(n * (n - 1)));
        std::set<std::pair<int, int>> pairs, teamRounds;
        int previousRound = 1;
        for (const Match& m : schedule) {
            EXPECT_NE(m.home, m.away);
            EXPECT_TRUE(pairs.insert({m.home, m.away}).second);
            EXPECT_TRUE(teamRounds.insert({m.round, m.home}).second);
            EXPECT_TRUE(teamRounds.insert({m.round, m.away}).second);
            EXPECT_GE(m.round, previousRound);
            previousRound = m.round;
        }
        EXPECT_EQ(schedule.front().round, 1);
        EXPECT_EQ(schedule.back().round, 2 * (n - 1));
    }
}

TEST(Schedule, RejectsOddOrTinyLeagues) {
    for (const int n : {-2, 0, 2, 5, 19}) EXPECT_THROW(makeSchedule(n), std::invalid_argument);
}
