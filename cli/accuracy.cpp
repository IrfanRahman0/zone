// Tests the engine's match predictions against real past seasons.
#include "accuracy.hpp"

#include <cstdio>
#include <exception>
#include <stdexcept>
#include <string>
#include <vector>

namespace {

std::string seasonName(int year) { return std::to_string(year) + "-" + std::to_string((year + 1) % 100); }

std::vector<PastSeason> loadSeasons(const std::string& data, int first, int last) {
    std::vector<PastSeason> seasons;
    for (int year = first; year <= last; ++year)
        seasons.push_back({seasonName(year), loadResults(data + "/premier-league-" + seasonName(year) + ".csv"),
                           loadResults(data + "/premier-league-" + seasonName(year - 1) + ".csv"),
                           loadResults(data + "/championship-" + seasonName(year - 1) + ".csv")});
    return seasons;
}

void printRow(const std::string& name, const std::vector<Prediction>& predictions) {
    const Accuracy a = measure(predictions);
    std::printf("%-18s %7zu | %6.4f %8.4f | %7.4f +/- %.4f | %5.1f%% %7.1f%%\n", name.c_str(), predictions.size(),
                a.modelLoss, a.baselineLoss, a.lead, 2 * a.leadError, 100 * a.modelPicks, 100 * a.baselinePicks);
}

void printSettings(const char* name, const RatingSettings& s) {
    std::printf("%-9s last season %.3f, Championship %.3f, average games %.2f, promoted attack %.3f, defense %.3f, "
                "uncertainty %.2f\n", name,
                s.previousWeight, s.promotedWeight, s.averageGames, s.promotedAttack, s.promotedDefense, s.uncertainty);
}

void run(const std::vector<std::string>& args) {
    const bool tuning = !args.empty() && args[0] == "--tune";
    if (args.size() > (tuning ? 2u : 1u)) throw std::invalid_argument("usage: accuracy-test [--tune] [data folder]");
    const std::string data = args.size() > (tuning ? 1u : 0u) ? args.back() : "data";

    // Settings are tuned on the older seasons and judged on the newer ones.
    const auto older = loadSeasons(data, 2016, 2022), newer = loadSeasons(data, 2023, 2026);

    RatingSettings settings;
    if (tuning) {
        printSettings("Current:", settings);
        settings = tune(older, settings);
        settings.uncertainty = tuneUncertainty(older, settings);
        printSettings("Tuned:", settings);
        std::printf("\n");
    }
    std::printf("Log loss: lower is better. Each match is predicted from earlier matches only.\n\n");
    std::printf("%-18s %7s | %6s %8s | %-18s | %6s %8s\n", "Season", "Matches", "Engine", "Baseline", "Engine's lead",
                "Engine", "Baseline");
    for (const auto& group : {older, newer})
        for (const PastSeason& s : group) printRow(s.name, predictAll({s}, settings));
    printRow("Older (tuning)", predictAll(older, settings));
    printRow("Newer (checking)", predictAll(newer, settings));
    std::printf("\nSeason-long confidence (1 is right, above 1 is too confident): older %.2f, newer %.2f\n",
                confidenceRatio(older, settings), confidenceRatio(newer, settings));
}

}  // namespace

int main(int argc, char** argv) {
    try {
        run({argv + 1, argv + argc});
    } catch (const std::exception& e) {
        std::fprintf(stderr, "Error: %s\n", e.what());
        return 1;
    }
}
