#include "accuracy.hpp"
#include <cmath>
#include <gtest/gtest.h>
#include <stdexcept>

namespace {
const std::vector<Result> previous{{"2025-01-01", "A", "B", 2, 0}, {"2025-01-02", "B", "A", 1, 1}};
const std::vector<Result> season{{"2026-01-01", "A", "B", 3, 0}, {"2026-01-01", "C", "D", 0, 2},
                                 {"2026-01-08", "B", "C", 1, 1}, {"2026-01-15", "D", "A", 0, 4}};
}  // namespace

TEST(Accuracy, ForecastAddsUp) {
    const Forecast f = forecast(1.6, 1.1);
    EXPECT_NEAR(f.win + f.draw + f.loss, 1, 1e-12);
    EXPECT_GT(f.win, f.loss);
    EXPECT_NEAR(forecast(1, 0).draw, std::exp(-1.0), 1e-12);
}

TEST(Accuracy, NeverLooksAtTheSameDayOrLater) {
    const auto original = predictSeason(season, previous, {});
    ASSERT_EQ(original.size(), 4u);
    auto changed = season;
    changed[1].awayGoals = 9;  // same day as match 0
    changed[3].awayGoals = 0;  // the last match
    const auto after = predictSeason(changed, previous, {});
    EXPECT_EQ(original[0].model, after[0].model);
    EXPECT_EQ(original[0].baseline, after[0].baseline);
    EXPECT_NE(original[2].model, after[2].model);  // but earlier results do count
}

TEST(Accuracy, SortsMatchesByDate) {
    const auto shuffled = predictSeason({season[3], season[2], season[0], season[1]}, previous, {});
    EXPECT_EQ(shuffled.front().match.date, "2026-01-01");
    EXPECT_EQ(shuffled.back().match.date, "2026-01-15");
    EXPECT_EQ(shuffled.back().model, predictSeason(season, previous, {}).back().model);
}

TEST(Accuracy, BaselineUsesEarlierRates) {
    // Last season: 1 home win, 1 draw. One extra of each avoids a chance of zero.
    const auto p = predictSeason(season, previous, {});
    EXPECT_DOUBLE_EQ(p[0].baseline, 2.0 / 5);  // home win
    EXPECT_DOUBLE_EQ(p[1].baseline, 1.0 / 5);  // away win
    EXPECT_DOUBLE_EQ(p[2].baseline, 2.0 / 7);  // draw, after 1 more home and away win
}

TEST(Accuracy, MeasuresLossLeadAndPicks) {
    const Accuracy a = measure({{{}, {}, 0.5, 0.25, true, false}, {{}, {}, 0.5, 0.5, true, true}});
    EXPECT_NEAR(a.modelLoss, std::log(2), 1e-12);
    EXPECT_NEAR(a.baselineLoss, 1.5 * std::log(2), 1e-12);
    EXPECT_NEAR(a.lead, 0.5 * std::log(2), 1e-12);
    EXPECT_NEAR(a.leadError, 0.5 * std::log(2), 1e-12);
    EXPECT_EQ(a.modelPicks, 1);
    EXPECT_EQ(a.baselinePicks, 0.5);
    EXPECT_THROW(measure({}), std::invalid_argument);
}

TEST(Accuracy, TuningNeverMakesItsOwnSeasonsWorse) {
    const std::vector<PastSeason> seasons{{"test", season, previous, {{"2025-01-01", "C", "D", 2, 1}}}};
    const RatingSettings start, tuned = tune(seasons, start);
    EXPECT_LT(measure(predictAll(seasons, tuned)).modelLoss, measure(predictAll(seasons, start)).modelLoss);
    EXPECT_EQ(predictAll({seasons[0], seasons[0]}).size(), 8u);
}

TEST(Accuracy, MoreUncertaintyMeansLessConfidence) {
    const std::vector<PastSeason> seasons{{"test", season, previous, {}}};
    RatingSettings certain, unsure;
    certain.uncertainty = 0;
    unsure.uncertainty = 0.4;
    EXPECT_LT(confidenceRatio(seasons, unsure, 1), confidenceRatio(seasons, certain, 1));
    EXPECT_THROW(confidenceRatio(seasons, {}, 4), std::invalid_argument);  // nothing left to check
}
