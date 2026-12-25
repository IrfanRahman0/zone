#include "strength.hpp"
#include <gtest/gtest.h>
#include <sstream>

namespace {
const RatingSettings settings{.previousWeight = 0.5, .promotedWeight = 0.25, .averageGames = 6, .promotedAttack = 0.52, .promotedDefense = 1.88};

League rate(const std::vector<Result>& current, const std::vector<Result>& previous, const std::vector<Result>& secondTier) {
    return rateTeams(teamsIn(current), current, previous, secondTier, settings);
}

Result match(std::string home, std::string away, int homeGoals, int awayGoals) {
    return {"2026-01-01", std::move(home), std::move(away), homeGoals, awayGoals};
}
const Team& find(const League& league, const std::string& name) {
    for (const Team& team : league.teams)
        if (team.name == name) return team;
    throw std::runtime_error("no team " + name);
}
}  // namespace

TEST(Strength, PullsShortRecordsTowardAverage) {
    // One match, 1.5 goals per team: A scored 2x the average, B none.
    const League league = rate({match("A", "B", 3, 0)}, {}, {});
    EXPECT_DOUBLE_EQ(find(league, "A").attack, 8.0 / 7);  // (2 + 6 x 1.0) / 7
    EXPECT_DOUBLE_EQ(find(league, "B").attack, 6.0 / 7);
    EXPECT_DOUBLE_EQ(find(league, "A").defense, 6.0 / 7);
    EXPECT_DOUBLE_EQ(find(league, "B").defense, 8.0 / 7);
    EXPECT_DOUBLE_EQ(league.homeAverage, 3.0);
    EXPECT_DOUBLE_EQ(league.awayAverage, 0.0);
}

TEST(Strength, PreviousSeasonCountsHalf) {
    const League league = rate({match("A", "B", 1, 1)}, {match("A", "B", 3, 0)}, {});
    EXPECT_DOUBLE_EQ(find(league, "A").attack, 8.0 / 7.5);  // (1 + 0.5 x 2 + 6) / 7.5
    EXPECT_DOUBLE_EQ(league.homeAverage, 2.5 / 1.5);
}

TEST(Strength, PromotedTeamsAreConverted) {
    // C is new. Before rescaling, A and B are exactly average.
    const std::vector<Result> current{match("A", "B", 1, 1), match("B", "C", 1, 1), match("C", "A", 1, 1)};
    const League league = rate(current, {match("A", "B", 1, 1)}, {match("C", "D", 1, 1)});
    const Team &a = find(league, "A"), &c = find(league, "C");
    EXPECT_NEAR(c.attack / a.attack, (2 + 0.25 * 0.52 + 6) / 8.25, 1e-12);
    EXPECT_NEAR(c.defense / a.defense, (2 + 0.25 * 1.88 + 6) / 8.25, 1e-12);
}

TEST(Strength, TeamsFromLastSeasonAreNotTreatedAsPromoted) {
    const std::vector<Result> current{match("A", "B", 1, 1)}, previous{match("A", "B", 2, 1)};
    EXPECT_DOUBLE_EQ(rate(current, previous, {match("A", "D", 9, 0)}).teams[0].attack,
                     rate(current, previous, {}).teams[0].attack);
}

TEST(Strength, AveragesAreOne) {
    const League league = rate({match("A", "B", 4, 1), match("B", "C", 2, 2), match("C", "A", 0, 3)},
                                    {match("A", "B", 2, 0)}, {match("C", "D", 5, 1)});
    double attack = 0, defense = 0;
    for (const Team& team : league.teams) {
        attack += team.attack;
        defense += team.defense;
    }
    EXPECT_NEAR(attack / 3, 1.0, 1e-12);
    EXPECT_NEAR(defense / 3, 1.0, 1e-12);
}

TEST(Strength, NeedsMatchesWithGoals) {
    EXPECT_THROW(rate({}, {}, {}), std::invalid_argument);
    EXPECT_THROW(rate({match("A", "B", 0, 0)}, {}, {}), std::invalid_argument);
}

TEST(Strength, ReadsBackExactlyWhatItWrote) {
    const League league = rate({match("A", "B", 4, 1), match("B", "Nott'm Forest", 2, 2)}, {match("A", "B", 2, 0)}, {});
    std::istringstream text(writeLeague(league));
    const League copy = readLeague(text, "strengths");
    EXPECT_EQ(copy.homeAverage, league.homeAverage);
    EXPECT_EQ(copy.awayAverage, league.awayAverage);
    EXPECT_EQ(copy.uncertainty, league.uncertainty);
    ASSERT_EQ(copy.teams.size(), 3u);
    for (std::size_t i = 0; i < 3; ++i) {
        EXPECT_EQ(copy.teams[i].name, league.teams[i].name);
        EXPECT_EQ(copy.teams[i].attack, league.teams[i].attack);
        EXPECT_EQ(copy.teams[i].defense, league.teams[i].defense);
    }
}

TEST(Strength, RejectsBrokenStrengths) {
    const std::string start = "home_average,away_average,uncertainty\n1.5,1.2,0.16\nteam,attack,defense\n";
    for (const std::string& text : {std::string(), std::string("<!DOCTYPE html>\n"), start, start + "A,1,1\n", start + "A,1,1\nB,1\n",
                                    start + "A,1,1\nB,nan,1\n", start + "A,1,1\nB,-1,1\n", start + "A,1,1\n,1,1\n"}) {
        std::istringstream in(text);
        EXPECT_THROW(readLeague(in, "strengths"), std::runtime_error) << text;
    }
}
