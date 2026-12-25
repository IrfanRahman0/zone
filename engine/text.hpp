#pragma once
// Small helpers shared by everything that reads text.
#include <charconv>
#include <istream>
#include <string>
#include <vector>

// Reads the next line, removing Windows line endings and the invisible UTF-8
// marker some files start with.
inline bool nextLine(std::istream& in, std::string& line, int& lineNumber) {
    if (!std::getline(in, line)) return false;
    if (++lineNumber == 1 && line.starts_with("\xEF\xBB\xBF")) line.erase(0, 3);
    if (!line.empty() && line.back() == '\r') line.pop_back();
    return true;
}

inline std::vector<std::string> splitCommas(const std::string& line) {
    std::vector<std::string> fields;
    std::size_t start = 0;
    for (std::size_t comma; (comma = line.find(',', start)) != std::string::npos; start = comma + 1)
        fields.push_back(line.substr(start, comma - start));
    fields.push_back(line.substr(start));
    return fields;
}

// True only if the whole text is a number that fits.
template <typename Number>
bool parseNumber(const std::string& text, Number& value) {
    const char* end = text.data() + text.size();
    const auto [stopped, error] = std::from_chars(text.data(), end, value);
    return error == std::errc{} && stopped == end;
}
