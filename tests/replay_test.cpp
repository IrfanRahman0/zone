#include "simulator.hpp"
#include <gtest/gtest.h>
#include <stdexcept>
#include <string>

namespace {
League league(int teamCount) {
    League l{{}, 1.5, 1.2};
    for (int i = 0; i < teamCount; ++i) l.teams.push_back({"Team " + std::to_string(i), 1.0 + 0.03 * i, 1.0});
    return l;
}
}  // namespace

TEST(Replay, EndsExactlyLikeTheSeasonTheOddsCounted) {
    const auto schedule = makeSchedule(20);
    for (std::uint64_t seed = 1; seed <= 50; ++seed) {
        const auto counted = simulate(league(20), schedule, 1, seed);  // only season 0
        const auto rounds = replay(league(20), schedule, seed, 0);
        ASSERT_EQ(rounds.size(), 38u);
        for (int place = 0; place < 20; ++place) {
            const Standing& s = rounds.back().table[place];
            EXPECT_EQ(counted[s.team].positionOdds[place], 1.0);
            EXPECT_EQ(counted[s.team].averagePoints, s.points);
        }
    }
}

TEST(Replay, EveryTeamPlaysOnceARoundAndPointsFollowTheScores) {
    const auto rounds = replay(league(6), makeSchedule(6), 3, 7);
    std::vector<int> points(6), difference(6);
    for (const PlayedRound& round : rounds) {
        ASSERT_EQ(round.matches.size(), 3u);
        for (const PlayedMatch& m : round.matches) {
            points[m.match.home] += m.homeGoals > m.awayGoals ? 3 : m.homeGoals == m.awayGoals;
            points[m.match.away] += m.awayGoals > m.homeGoals ? 3 : m.homeGoals == m.awayGoals;
            difference[m.match.home] += m.homeGoals - m.awayGoals;
            difference[m.match.away] += m.awayGoals - m.homeGoals;
        }
        ASSERT_EQ(round.table.size(), 6u);
        for (const Standing& s : round.table) {
            EXPECT_EQ(s.points, points[s.team]);
            EXPECT_EQ(s.goalDifference, difference[s.team]);
        }
    }
}

TEST(Replay, CountsWinningAndLosingRuns) {
    // Team 0 wins every match except its second, a draw.
    const auto schedule = makeSchedule(4);
    Changes changes;
    int match = 0;
    for (const Match& m : schedule) {
        if (m.home != 0 && m.away != 0) continue;
        const int us = match++ == 1 ? 0 : 1;
        changes.results.push_back({m.home, m.away, m.home == 0 ? us : 0, m.away == 0 ? us : 0});
    }
    const auto rounds = replay(league(4), schedule, 1, 0, changes);
    const auto streak = [&](int round, int team) {
        for (const Standing& s : rounds[round].table)
            if (s.team == team) return s.streak;
        return 99;
    };
    EXPECT_EQ(streak(0, 0), 1);
    EXPECT_EQ(streak(1, 0), 0);
    EXPECT_EQ(streak(2, 0), 1);
    EXPECT_EQ(streak(5, 0), 4);
    const PlayedMatch& first = rounds[0].matches[0];
    const int loser = first.match.home == 0 ? first.match.away : first.match.home;
    EXPECT_EQ(streak(0, loser), -1);
}

TEST(Replay, RejectsASeasonThatCannotExist) {
    EXPECT_THROW(replay(league(4), makeSchedule(4), 1, -1), std::invalid_argument);
}
