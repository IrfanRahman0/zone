#include "changes.hpp"
#include <gtest/gtest.h>
#include <sstream>
#include <stdexcept>

namespace {
const League league{{{"Arsenal", 1, 1}, {"Man City", 1, 1}, {"Nott'm Forest", 1, 1}, {"Everton", 1, 1}}, 1.5, 1.2};

Changes read(const std::string& text) {
    std::istringstream in(text);
    return readChanges(in, "changes.txt", league);
}
}  // namespace

TEST(Changes, ReadsAllSixKinds) {
    const Changes c = read(
        "\xEF\xBB\xBF# my changes\r\n\r\n"
        "strength, Arsenal, attack, 0.90\r\n"
        "injury, Man City, 2, 4, defense, 1.2\r\n"
        "rest, Nott'm Forest, 1, 6, 3\r\n"
        "pressure, Everton, 0.8\r\n"
        "result,Arsenal,Everton,0,1\r\n"
        "points, Everton, -6\r\n"
        "  # points, Arsenal, -6\r\n");
    EXPECT_EQ(c.size(), 6u);
    ASSERT_EQ(c.effects.size(), 2u);
    EXPECT_EQ(c.effects[0].fromRound, 1);
    EXPECT_EQ(c.effects[0].toRound, 6);  // the last round for 4 teams
    EXPECT_EQ(c.effects[0].attackMult, 0.9);
    EXPECT_EQ(c.effects[0].defenseMult, 1);
    EXPECT_EQ(c.effects[1].team, 1);
    EXPECT_EQ(c.effects[1].fromRound, 2);
    EXPECT_EQ(c.effects[1].toRound, 4);
    EXPECT_EQ(c.effects[1].attackMult, 1);
    EXPECT_EQ(c.effects[1].defenseMult, 1.2);
    ASSERT_EQ(c.rest.size(), 1u);
    EXPECT_EQ(c.rest[0].team, 2);
    EXPECT_EQ(c.rest[0].days, 3);
    ASSERT_EQ(c.pressure.size(), 1u);
    EXPECT_EQ(c.pressure[0].level, 0.8);
    ASSERT_EQ(c.results.size(), 1u);
    EXPECT_EQ(c.results[0].away, 3);
    EXPECT_EQ(c.results[0].awayGoals, 1);
    ASSERT_EQ(c.points.size(), 1u);
    EXPECT_EQ(c.points[0].points, -6);
}

TEST(Changes, ReadsPlaces) {
    EXPECT_EQ(read("").places.championsLeague, 5);
    const Changes c = read("places, 1, 0, 2, 1");
    EXPECT_EQ(c.places.championsLeague, 1);
    EXPECT_EQ(c.places.europaLeague, 0);
    EXPECT_EQ(c.places.conferenceLeague, 2);
    EXPECT_EQ(c.places.relegated, 1);
    EXPECT_EQ(c.size(), 0u);
}

TEST(Changes, BadLinesNameTheFileAndLine) {
    for (const std::string bad :
         {"transfer, Arsenal, 1", "strength, Spurs, attack, 0.9", "strength, Arsenal, midfield, 0.9",
          "strength, Arsenal, attack", "strength, Arsenal, attack, 0.9, 1", "strength, Arsenal, attack, 0.05",
          "strength, Arsenal, attack, 3.1", "strength, Arsenal, attack, nan", "injury, Arsenal, 0, 3, attack, 0.9",
          "injury, Arsenal, 1, 7, attack, 0.9", "injury, Arsenal, 4, 3, attack, 0.9", "rest, Arsenal, 1, 3, 1",
          "rest, Arsenal, 1, 3, 15", "rest, Arsenal, 1, 3, 2.5", "pressure, Arsenal, 1.1", "pressure, Arsenal, -0.1",
          "result, Arsenal, Arsenal, 1, 0", "result, Arsenal, Everton, -1, 0", "result, Arsenal, Everton, 31, 0",
          "places, 1, 1, 1", "places, 2, 1, 1, 1", "places, -1, 1, 1, 1", "points, Everton, six", "points, Everton, -101"}) {
        try {
            read("# first line\n" + bad + "\n");
            ADD_FAILURE() << "accepted: " << bad;
        } catch (const std::runtime_error& e) {
            EXPECT_NE(std::string(e.what()).find("changes.txt:2: "), std::string::npos) << e.what();
        }
    }
}

TEST(Changes, MissingFileThrows) { EXPECT_THROW(loadChanges("no-such-file.txt", league), std::runtime_error); }
