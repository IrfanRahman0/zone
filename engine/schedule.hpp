#pragma once
#include <vector>

struct Match {
    int home, away;  // positions in League::teams
    int round;       // starts at 1
};

// Every team plays every other team home and away, once per round.
std::vector<Match> makeSchedule(int teamCount);
