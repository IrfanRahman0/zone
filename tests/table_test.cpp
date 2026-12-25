#include "table.hpp"
#include <gtest/gtest.h>

namespace {
std::vector<int> rank(Table& table, int season = 0) {
    Random random(1, season);
    return table.rank(random);
}
}  // namespace

TEST(Table, AwardsPointsAndClears) {
    Table table(4);
    table.addResult(0, 1, 2, 0);
    table.addResult(2, 3, 1, 1);
    EXPECT_EQ(table.points(0), 3);
    EXPECT_EQ(table.points(1), 0);
    EXPECT_EQ(table.points(2), 1);
    EXPECT_EQ(table.points(3), 1);
    table.clear();
    for (int t = 0; t < 4; ++t) EXPECT_EQ(table.points(t), 0);
}

TEST(Table, PointsComeBeforeGoalDifference) {
    Table table(4);
    table.addResult(1, 2, 9, 0);  // 1: 3 points, +9
    table.addResult(0, 2, 1, 0);
    table.addResult(0, 3, 0, 0);  // 0: 4 points, +1
    EXPECT_EQ(rank(table), (std::vector<int>{0, 1, 3, 2}));
}

TEST(Table, GoalDifferenceThenGoalsScored) {
    Table table(4);
    table.addResult(3, 0, 1, 0);  // 3: +1, scored 1
    table.addResult(2, 0, 2, 1);  // 2: +1, scored 2
    table.addResult(1, 0, 2, 0);  // 1: +2, scored 2
    EXPECT_EQ(rank(table), (std::vector<int>{1, 2, 3, 0}));
}

TEST(Table, HeadToHeadPointsComeNext) {
    Table table(4);
    table.addResult(1, 0, 1, 0);  // 1 beat 0
    table.addResult(0, 2, 1, 0);
    table.addResult(3, 1, 1, 0);  // 0, 1: 3 points, scored 1, conceded 1
    table.addResult(2, 3, 5, 0);
    EXPECT_EQ(rank(table), (std::vector<int>{2, 1, 0, 3}));
}

TEST(Table, HeadToHeadAwayGoalsComeLast) {
    // 0 and 1 win one match each by one goal. 1 scored 2 away, 0 scored none.
    // The matches against 2 make their overall goals equal.
    Table table(4);
    table.addResult(0, 1, 3, 2);
    table.addResult(1, 0, 1, 0);
    table.addResult(0, 2, 0, 0);
    table.addResult(1, 2, 0, 0);
    EXPECT_EQ(table.points(0), table.points(1));
    for (int season = 0; season < 20; ++season) EXPECT_EQ(rank(table, season)[0], 1);
}

TEST(Table, ThreeWayTieIgnoresMatchesAgainstOthers) {
    // 0, 1 and 2 all finish on 6 points, 3 scored and 3 conceded.
    // Between themselves: 0 has 6 points, 1 has 3, 2 has 0.
    Table table(5);
    table.addResult(0, 1, 1, 0);
    table.addResult(0, 2, 1, 0);
    table.addResult(1, 2, 1, 0);
    table.addResult(3, 0, 3, 1);
    table.addResult(1, 3, 2, 1);
    table.addResult(3, 1, 1, 0);
    table.addResult(2, 3, 2, 1);
    table.addResult(2, 4, 1, 0);
    for (int t = 0; t < 3; ++t) ASSERT_EQ(table.points(t), 6);
    for (int season = 0; season < 20; ++season) {
        const auto order = rank(table, season);
        std::vector<int> tied;
        for (int t : order)
            if (t < 3) tied.push_back(t);
        EXPECT_EQ(tied, (std::vector<int>{0, 1, 2}));
    }
}

TEST(Table, CompleteTiesAreSettledFairlyAtRandom) {
    Table table(4);
    int firsts[4]{};
    for (int season = 0; season < 4000; ++season) ++firsts[rank(table, season)[0]];
    for (int count : firsts) EXPECT_NEAR(count, 1000, 150);
}

TEST(Table, ReplacingAResultIsLikeNeverPlayingTheFirstOne) {
    Table swapped(4), fresh(4);
    for (Table* t : {&swapped, &fresh}) t->addResult(2, 1, 2, 2);
    swapped.addResult(0, 1, 5, 0);
    swapped.replaceResult(0, 1, 0, 1);
    fresh.addResult(0, 1, 0, 1);
    for (int t = 0; t < 4; ++t) EXPECT_EQ(swapped.points(t), fresh.points(t));
    EXPECT_EQ(rank(swapped), rank(fresh));
    EXPECT_EQ(swapped.score(0, 1).away, 1);
}

TEST(Table, PositionAgreesWithRank) {
    Random goals(3, 0);
    for (int season = 0; season < 300; ++season) {
        Table table(6);
        for (int h = 0; h < 6; ++h)
            for (int a = 0; a < 6; ++a)  // low scores, so there are plenty of ties
                if (h != a) table.addResult(h, a, goals.uniform() < 0.3, goals.uniform() < 0.3);
        const auto order = rank(table, season);
        for (int place = 0; place < 6; ++place) EXPECT_EQ(table.position(order[place], Random(1, season)), place + 1);
    }
}
