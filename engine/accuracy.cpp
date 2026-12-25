#include "accuracy.hpp"

#include "table.hpp"

#include <algorithm>
#include <cmath>
#include <limits>
#include <stdexcept>

namespace {

// Dates are written year-month-day, so alphabetical order is date order.
void sortByDate(std::vector<Result>& results) {
    std::stable_sort(results.begin(), results.end(), [](const Result& a, const Result& b) { return a.date < b.date; });
}

// A team's position in an alphabetical list.
int numberOf(const std::string& name, const std::vector<std::string>& teams) {
    return static_cast<int>(std::lower_bound(teams.begin(), teams.end(), name) - teams.begin());
}

// Picks out the value for what really happened.
double chanceOf(const Result& r, const Forecast& f) {
    return r.homeGoals > r.awayGoals ? f.win : r.homeGoals == r.awayGoals ? f.draw : f.loss;
}

bool pickedRight(const Result& r, const Forecast& f) {
    return chanceOf(r, f) == std::max({f.win, f.draw, f.loss});
}

}  // namespace

std::vector<Prediction> predictSeason(std::vector<Result> season, const std::vector<Result>& previous,
                                      const std::vector<Result>& secondTier, const RatingSettings& settings) {
    sortByDate(season);
    const std::vector<std::string> teams = teamsIn(season);

    Forecast counts{1, 1, 1};  // one of each, so nothing starts out impossible
    const auto count = [&](const Result& r) {
        ++(r.homeGoals > r.awayGoals ? counts.win : r.homeGoals == r.awayGoals ? counts.draw : counts.loss);
    };
    std::for_each(previous.begin(), previous.end(), count);

    std::vector<Prediction> predictions;
    std::vector<Result> played;
    for (auto day = season.begin(); day != season.end();) {
        const auto nextDay = std::find_if(day, season.end(), [&](const Result& r) { return r.date != day->date; });
        const League league = rateTeams(teams, played, previous, secondTier, settings);
        const double total = counts.win + counts.draw + counts.loss;
        const Forecast usual{counts.win / total, counts.draw / total, counts.loss / total};

        for (auto match = day; match != nextDay; ++match) {
            const Fixture fixture = prepare(league, {{numberOf(match->home, teams), numberOf(match->away, teams), 1}}, {}).front();
            const Forecast ours = forecast(fixture.homeGoals, fixture.awayGoals);
            predictions.push_back({*match, ours, chanceOf(*match, ours), chanceOf(*match, usual), pickedRight(*match, ours),
                                   pickedRight(*match, usual)});
        }
        // Only now, with the whole day predicted, may its results be used.
        std::for_each(day, nextDay, count);
        played.insert(played.end(), day, nextDay);
        day = nextDay;
    }
    return predictions;
}

Accuracy measure(const std::vector<Prediction>& predictions) {
    if (predictions.empty()) throw std::invalid_argument("there are no predictions to measure");
    const double n = static_cast<double>(predictions.size());
    Accuracy a{};
    double squares = 0;
    for (const Prediction& p : predictions) {
        const double lead = std::log(p.model) - std::log(p.baseline);
        a.modelLoss -= std::log(p.model) / n;
        a.baselineLoss -= std::log(p.baseline) / n;
        a.lead += lead / n;
        squares += lead * lead;
        a.modelPicks += p.modelPick / n;
        a.baselinePicks += p.baselinePick / n;
    }
    if (n > 1) a.leadError = std::sqrt(std::max(0.0, squares / n - a.lead * a.lead) / (n - 1));
    return a;
}

std::vector<Prediction> predictAll(const std::vector<PastSeason>& seasons, const RatingSettings& settings) {
    std::vector<Prediction> all;
    for (const PastSeason& s : seasons) {
        const auto some = predictSeason(s.season, s.previous, s.secondTier, settings);
        all.insert(all.end(), some.begin(), some.end());
    }
    return all;
}

RatingSettings tune(const std::vector<PastSeason>& seasons, RatingSettings settings) {
    double best = measure(predictAll(seasons, settings)).modelLoss;
    // Start with big steps, then make smaller ones around the best settings.
    for (const double step : {1.5, 1.2, 1.05}) {
        for (bool improved = true; improved;) {
            improved = false;
            for (double RatingSettings::*setting :
                 {&RatingSettings::previousWeight, &RatingSettings::promotedWeight, &RatingSettings::averageGames,
                  &RatingSettings::promotedAttack, &RatingSettings::promotedDefense}) {
                for (const double factor : {step, 1 / step}) {
                    RatingSettings trial = settings;
                    trial.*setting *= factor;
                    const double loss = measure(predictAll(seasons, trial)).modelLoss;
                    if (loss < best - 1e-6) {  // ignore gains too small to matter
                        best = loss;
                        settings = trial;
                        improved = true;
                    }
                }
            }
        }
    }
    return settings;
}

double confidenceRatio(const std::vector<PastSeason>& seasons, const RatingSettings& settings, int ratedMatches) {
    double squares = 0;
    int count = 0;
    for (const PastSeason& s : seasons) {
        std::vector<Result> season = s.season;
        if (static_cast<int>(season.size()) <= ratedMatches) continue;  // not enough of it left to check
        sortByDate(season);
        const std::vector<Result> before(season.begin(), season.begin() + ratedMatches);
        const std::vector<std::string> teams = teamsIn(season);

        std::vector<Match> rest;
        Table real(static_cast<int>(teams.size()));
        for (auto r = season.begin() + ratedMatches; r != season.end(); ++r) {
            rest.push_back({numberOf(r->home, teams), numberOf(r->away, teams), 1});
            real.addResult(rest.back().home, rest.back().away, r->homeGoals, r->awayGoals);
        }
        const auto outcomes = simulate(rateTeams(teams, before, s.previous, s.secondTier, settings), rest, 2000, 1);
        for (std::size_t team = 0; team < teams.size(); ++team) {
            if (outcomes[team].pointsSpread == 0) continue;  // no matches left
            const double miss = (real.points(static_cast<int>(team)) - outcomes[team].averagePoints) / outcomes[team].pointsSpread;
            squares += miss * miss;
            ++count;
        }
    }
    if (count == 0) throw std::invalid_argument("no season has enough matches left to check");
    return std::sqrt(squares / count);
}

double tuneUncertainty(const std::vector<PastSeason>& seasons, RatingSettings settings) {
    double best = 0, bestMiss = std::numeric_limits<double>::infinity();
    for (int percent = 0; percent <= 40; ++percent) {
        settings.uncertainty = percent / 100.0;
        const double miss = std::abs(confidenceRatio(seasons, settings) - 1);
        if (miss < bestMiss) {
            bestMiss = miss;
            best = settings.uncertainty;
        }
    }
    return best;
}
