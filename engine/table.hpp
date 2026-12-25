#pragma once
#include "random.hpp"
#include <vector>

// The league table for one season. Reused between seasons to avoid allocating.
class Table {
public:
    explicit Table(int teamCount);

    void clear();
    void addResult(int home, int away, int homeGoals, int awayGoals);

    struct Score {
        int home = 0, away = 0;
        bool played = false;
    };
    const Score& score(int home, int away) const { return scores_[home * teamCount_ + away]; }

    // Swaps the score of a match that has already been added.
    void replaceResult(int home, int away, int homeGoals, int awayGoals);
    void addPoints(int team, int points) { rows_[team].points += points; }  // negative for a deduction

    // Team numbers from first to last. `random` settles ties the rules cannot.
    const std::vector<int>& rank(Random& random);

    // Where one team finishes, 1 for first. The same answer as rank(), but faster.
    int position(int team, Random random);

    int points(int team) const { return rows_[team].points; }
    int goalDifference(int team) const { return rows_[team].goalsFor - rows_[team].goalsAgainst; }

private:
    struct Row {
        int points = 0, goalsFor = 0, goalsAgainst = 0;
        int headToHeadPoints = 0, headToHeadAwayGoals = 0;
        double drawnLot = 0;
    };
    void count(int home, int away, int homeGoals, int awayGoals, int times);
    void breakTie(std::vector<int>::iterator first, std::vector<int>::iterator last, Random& random);

    int teamCount_;
    std::vector<Row> rows_;
    std::vector<Score> scores_;  // one slot per home/away pair
    std::vector<int> order_;
};
