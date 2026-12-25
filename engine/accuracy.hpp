#pragma once
#include "results.hpp"
#include "simulator.hpp"
#include "strength.hpp"
#include <vector>

struct Prediction {
    Result match;
    Forecast forecast;  // our engine's chances, from the home team's side
    // The chance each one gave to what really happened:
    double model;     // our engine
    double baseline;  // always guesses the usual home win, draw and away win rates
    bool modelPick, baselinePick;  // was the most likely result the right one?
};

// Predicts every match in `season` using only matches from earlier dates.
std::vector<Prediction> predictSeason(std::vector<Result> season, const std::vector<Result>& previous,
                                      const std::vector<Result>& secondTier,
                                      const RatingSettings& settings = {});

struct Accuracy {
    double modelLoss, baselineLoss;    // average surprise (log loss), lower is better
    double lead, leadError;            // baselineLoss - modelLoss, and its standard error
    double modelPicks, baselinePicks;  // share of matches picked correctly
};

Accuracy measure(const std::vector<Prediction>& predictions);

struct PastSeason {
    std::string name;
    std::vector<Result> season, previous, secondTier;
};

// Predictions for several seasons in one list.
std::vector<Prediction> predictAll(const std::vector<PastSeason>& seasons, const RatingSettings& settings = {});

// Checks how confident season-long odds are. Rates teams after `ratedMatches`
// matches, simulates the rest of each season, and compares with real points.
// 1 is right, above 1 is too confident, below 1 is too cautious.
double confidenceRatio(const std::vector<PastSeason>& seasons, const RatingSettings& settings = {},
                       int ratedMatches = 160);

// The uncertainty that brings confidenceRatio closest to 1.
double tuneUncertainty(const std::vector<PastSeason>& seasons, RatingSettings settings = {});

// Adjusts one setting at a time, keeping any step that lowers the log loss,
// until no step helps. Only give it seasons you will not use to judge the result.
RatingSettings tune(const std::vector<PastSeason>& seasons, RatingSettings settings = {});
