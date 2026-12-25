#include "table.hpp"

#include <algorithm>
#include <numeric>
#include <tuple>

Table::Table(int teamCount)
    : teamCount_(teamCount), rows_(teamCount), scores_(teamCount * teamCount), order_(teamCount) {}

void Table::clear() {
    std::fill(rows_.begin(), rows_.end(), Row{});
    std::fill(scores_.begin(), scores_.end(), Score{});
}

// Counts a score once (times = 1) or takes it away again (times = -1).
void Table::count(int home, int away, int homeGoals, int awayGoals, int times) {
    Row &h = rows_[home], &a = rows_[away];
    h.goalsFor += times * homeGoals;
    h.goalsAgainst += times * awayGoals;
    a.goalsFor += times * awayGoals;
    a.goalsAgainst += times * homeGoals;
    h.points += times * (homeGoals > awayGoals ? 3 : homeGoals == awayGoals);
    a.points += times * (awayGoals > homeGoals ? 3 : homeGoals == awayGoals);
}

void Table::addResult(int home, int away, int homeGoals, int awayGoals) {
    count(home, away, homeGoals, awayGoals, 1);
    scores_[home * teamCount_ + away] = {homeGoals, awayGoals, true};
}

void Table::replaceResult(int home, int away, int homeGoals, int awayGoals) {
    const Score old = score(home, away);
    count(home, away, old.home, old.away, -1);
    addResult(home, away, homeGoals, awayGoals);
}

int Table::position(int team, Random random) {
    const Row& us = rows_[team];
    const int ourDifference = us.goalsFor - us.goalsAgainst;
    int above = 0;
    for (int other = 0; other < teamCount_; ++other) {
        const Row& them = rows_[other];
        if (other == team || them.points < us.points) continue;
        const int theirDifference = them.goalsFor - them.goalsAgainst;
        if (them.points > us.points || theirDifference > ourDifference) {
            ++above;
        } else if (theirDifference == ourDifference) {
            if (them.goalsFor > us.goalsFor) ++above;
            // Level on everything: only the full tiebreakers can decide.
            if (them.goalsFor == us.goalsFor) {
                const std::vector<int>& order = rank(random);
                return static_cast<int>(std::find(order.begin(), order.end(), team) - order.begin()) + 1;
            }
        }
    }
    return above + 1;
}

const std::vector<int>& Table::rank(Random& random) {
    const auto record = [this](int team) {
        const Row& r = rows_[team];
        return std::tuple(r.points, r.goalsFor - r.goalsAgainst, r.goalsFor);
    };
    std::iota(order_.begin(), order_.end(), 0);
    std::sort(order_.begin(), order_.end(), [&](int a, int b) { return record(a) > record(b); });

    // Find each group of teams that is still level, and settle it.
    for (auto first = order_.begin(); first != order_.end();) {
        const auto last = std::find_if(first, order_.end(), [&](int team) { return record(team) != record(*first); });
        if (last - first > 1) breakTie(first, last, random);
        first = last;
    }
    return order_;
}

void Table::breakTie(std::vector<int>::iterator first, std::vector<int>::iterator last, Random& random) {
    std::sort(first, last);  // a fixed order, so the random draws are repeatable
    for (auto team = first; team != last; ++team) {
        Row& row = rows_[*team];
        row.headToHeadPoints = row.headToHeadAwayGoals = 0;
        row.drawnLot = random.uniform();
        for (auto other = first; other != last; ++other) {
            if (other == team) continue;
            if (const Score& s = score(*team, *other); s.played)
                row.headToHeadPoints += s.home > s.away ? 3 : s.home == s.away;
            if (const Score& s = score(*other, *team); s.played) {
                row.headToHeadPoints += s.away > s.home ? 3 : s.home == s.away;
                row.headToHeadAwayGoals += s.away;
            }
        }
    }
    const auto headToHead = [this](int team) {
        const Row& r = rows_[team];
        return std::tuple(r.headToHeadPoints, r.headToHeadAwayGoals, r.drawnLot);
    };
    std::sort(first, last, [&](int a, int b) { return headToHead(a) > headToHead(b); });
}
