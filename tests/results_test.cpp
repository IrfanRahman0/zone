#include "results.hpp"
#include <gtest/gtest.h>
#include <sstream>

namespace {
const std::string header = "date,home,away,home_goals,away_goals\n";

std::string errorFor(const std::string& text) {
    std::istringstream in(text);
    try {
        readResults(in, "test.csv");
    } catch (const std::runtime_error& e) {
        return e.what();
    }
    return "no error";
}
}  // namespace

TEST(Results, ReadsWindowsFileWithMarkerAndBlankLastLine) {
    std::istringstream in(
        "\xEF\xBB\xBF"
        "date,home,away,home_goals,away_goals\r\n"
        "2026-08-21,Arsenal,Nott'm Forest,3,0\r\n\r\n");
    const auto results = readResults(in, "test.csv");
    ASSERT_EQ(results.size(), 1u);
    EXPECT_EQ(results[0].date, "2026-08-21");
    EXPECT_EQ(results[0].away, "Nott'm Forest");
    EXPECT_EQ(results[0].homeGoals, 3);
    EXPECT_EQ(results[0].awayGoals, 0);
}

TEST(Results, BadRowsNameTheFileAndLine) {
    const std::string good = "2026-08-21,A,B,1,0\n";
    for (const std::string bad : {"2026-08-22,A,B,x,0\n", "2026-08-22,A,B,1\n", "2026-08-22,A,B,1,-1\n",
                                  "2026-08-22,A,B,1,2x\n", "2026-08-22,A,A,1,0\n", "2026-08-22,,B,1,0\n",
                                  "2026-08-22,A,B,1,0,9\n"})
        EXPECT_NE(errorFor(header + good + bad).find("test.csv:3"), std::string::npos) << bad;
}

TEST(Results, WrongHeaderAndMissingFileThrow) {
    EXPECT_NE(errorFor("Div,Date\n").find("test.csv:1"), std::string::npos);
    EXPECT_THROW(loadResults("no-such-file.csv"), std::runtime_error);
}
