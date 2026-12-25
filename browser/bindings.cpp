// The only door between the website and the engine. It turns engine types into
// values TypeScript understands, and contains no simulation maths.
#include "changes.hpp"
#include "results.hpp"
#include "schedule.hpp"
#include "simulator.hpp"
#include "strength.hpp"

#include <emscripten/bind.h>
#include <exception>
#include <memory>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

using emscripten::val;

// Names for the TypeScript types registered below.
EMSCRIPTEN_DECLARE_VAL_TYPE(Text)
EMSCRIPTEN_DECLARE_VAL_TYPE(Numbers)
EMSCRIPTEN_DECLARE_VAL_TYPE(Teams)
EMSCRIPTEN_DECLARE_VAL_TYPE(Matches)
EMSCRIPTEN_DECLARE_VAL_TYPE(Outcomes)
EMSCRIPTEN_DECLARE_VAL_TYPE(MatchImpacts)
EMSCRIPTEN_DECLARE_VAL_TYPE(PlayedMatches)
EMSCRIPTEN_DECLARE_VAL_TYPE(Standings)
EMSCRIPTEN_DECLARE_VAL_TYPE(PlayedRounds)

namespace {

// Runs `work`, turning a C++ error into a normal JavaScript Error.
template <typename Work>
auto withErrors(Work work) {
    std::string message;
    try {
        return work();
    } catch (const std::exception& e) {
        message = e.what();
    }
    val::global("Error").new_(message).throw_();
}

std::vector<Result> parseResults(const std::string& csv, const std::string& name) {
    std::istringstream in(csv);
    return readResults(in, name);
}

// A league loaded once, then simulated as often as the user likes.
class Simulator {
public:
    explicit Simulator(League league)
        : league_(std::move(league)), schedule_(makeSchedule(static_cast<int>(league_.teams.size()))) {}

    // The rated teams as text for loadStrengths(), so the website never needs the match results.
    std::string strengths() const { return writeLeague(league_); }
    Teams teams() const { return Teams(val::array(league_.teams)); }
    Matches schedule() const { return Matches(val::array(schedule_)); }

    // `changes` holds one change per line, like "injury, Arsenal, 20, 27, attack, 0.85". Empty means a normal season.
    Outcomes odds(const std::string& changes, int seasons, int seed) const {
        return withErrors(
            [&] { return Outcomes(val::array(simulate(league_, schedule_, seasons, seed, parse(changes)))); });
    }

    // One of the seasons that odds() counts, round by round. The first is number 0.
    PlayedRounds replay(const std::string& changes, int seed, int season) const {
        return withErrors(
            [&] { return PlayedRounds(val::array(::replay(league_, schedule_, seed, season, parse(changes)))); });
    }

    Places places(const std::string& changes) const {
        return withErrors([&] { return parse(changes).places; });
    }

    MatchImpacts matters(const std::string& changes, int seasons, int seed, int team, int first, int last) const {
        return withErrors([&] {
            return MatchImpacts(
                val::array(matchImpacts(league_, schedule_, seasons, seed, parse(changes), team, first, last)));
        });
    }

private:
    Changes parse(const std::string& text) const {
        std::istringstream in(text);
        return readChanges(in, "changes", league_);
    }

    League league_;
    std::vector<Match> schedule_;
};

std::unique_ptr<Simulator> loadLeague(const std::string& current, const std::string& previous,
                                      const std::string& secondTier) {
    return withErrors([&] {
        return std::make_unique<Simulator>(rateTeams(parseResults(current, "this season"), parseResults(previous, "last season"),
                                                     parseResults(secondTier, "second tier")));
    });
}

std::unique_ptr<Simulator> loadStrengths(const std::string& text) {
    return withErrors([&] {
        std::istringstream in(text);
        return std::make_unique<Simulator>(readLeague(in, "strengths"));
    });
}

Text teamName(const Team& t) { return Text(val(t.name)); }
void setTeamName(Team& t, Text name) { t.name = name.as<std::string>(); }

Numbers positionOdds(const Outcome& o) { return Numbers(val::array(o.positionOdds)); }
void setPositionOdds(Outcome& o, Numbers odds) { o.positionOdds = emscripten::vecFromJSArray<double>(odds); }

PlayedMatches playedMatches(const PlayedRound& r) { return PlayedMatches(val::array(r.matches)); }
void setPlayedMatches(PlayedRound& r, PlayedMatches m) { r.matches = emscripten::vecFromJSArray<PlayedMatch>(m); }
Standings standings(const PlayedRound& r) { return Standings(val::array(r.table)); }
void setStandings(PlayedRound& r, Standings s) { r.table = emscripten::vecFromJSArray<Standing>(s); }

}  // namespace

EMSCRIPTEN_BINDINGS(season_simulator) {
    using namespace emscripten;

    register_type<Text>("string");
    register_type<Numbers>("number[]");
    register_type<Teams>("Team[]");
    register_type<Matches>("Match[]");
    register_type<Outcomes>("Outcome[]");
    register_type<MatchImpacts>("MatchImpact[]");
    register_type<PlayedMatches>("PlayedMatch[]");
    register_type<Standings>("Standing[]");
    register_type<PlayedRounds>("PlayedRound[]");

    value_object<Team>("Team")
        .field("name", &teamName, &setTeamName)
        .field("attack", &Team::attack)
        .field("defense", &Team::defense);
    value_object<Match>("Match").field("home", &Match::home).field("away", &Match::away).field("round", &Match::round);
    value_object<Outcome>("Outcome")
        .field("averagePoints", &Outcome::averagePoints)
        .field("pointsSpread", &Outcome::pointsSpread)
        .field("positionOdds", &positionOdds, &setPositionOdds);
    value_object<MatchImpact>("MatchImpact")
        .field("match", &MatchImpact::match)
        .field("homeWin", &MatchImpact::homeWin)
        .field("draw", &MatchImpact::draw)
        .field("awayWin", &MatchImpact::awayWin);
    value_object<PlayedMatch>("PlayedMatch")
        .field("match", &PlayedMatch::match)
        .field("homeGoals", &PlayedMatch::homeGoals)
        .field("awayGoals", &PlayedMatch::awayGoals);
    value_object<Standing>("Standing")
        .field("team", &Standing::team)
        .field("points", &Standing::points)
        .field("goalDifference", &Standing::goalDifference)
        .field("streak", &Standing::streak);
    value_object<PlayedRound>("PlayedRound")
        .field("matches", &playedMatches, &setPlayedMatches)
        .field("table", &standings, &setStandings);
    value_object<Places>("Places")
        .field("championsLeague", &Places::championsLeague)
        .field("europaLeague", &Places::europaLeague)
        .field("conferenceLeague", &Places::conferenceLeague)
        .field("relegated", &Places::relegated);

    class_<Simulator>("Simulator")
        .function("strengths", &Simulator::strengths)
        .function("teams", &Simulator::teams)
        .function("schedule", &Simulator::schedule)
        .function("odds(changes, seasons, seed)", &Simulator::odds)
        .function("replay(changes, seed, season)", &Simulator::replay)
        .function("places(changes)", &Simulator::places)
        .function("matters(changes, seasons, seed, team, first, last)", &Simulator::matters);
    function("loadLeague(current, previous, secondTier)", &loadLeague);
    function("loadStrengths(text)", &loadStrengths);
}
