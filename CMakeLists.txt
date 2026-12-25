cmake_minimum_required(VERSION 3.24)
project(SeasonSimulator LANGUAGES CXX)

if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(MINGW)
  # Build the C++ library into each program. Otherwise Windows may load a
  # different copy, such as the one that comes with Git, and fail to start.
  add_link_options(-static)
endif()
find_package(Threads REQUIRED)

add_library(engine
  engine/accuracy.cpp
  engine/changes.cpp
  engine/results.cpp
  engine/schedule.cpp
  engine/simulator.cpp
  engine/strength.cpp
  engine/table.cpp)
target_include_directories(engine PUBLIC engine)
target_link_libraries(engine PUBLIC Threads::Threads)
target_compile_options(engine PRIVATE -Wall -Wextra -Wpedantic)

if(EMSCRIPTEN)
  # The browser build: engine.wasm, engine.js to load it, and engine.d.ts with
  # its TypeScript types. All three are generated, never edited by hand.
  add_executable(engine-browser browser/bindings.cpp)
  set_target_properties(engine-browser PROPERTIES OUTPUT_NAME engine)
  target_link_libraries(engine-browser PRIVATE engine)
  target_compile_options(engine-browser PRIVATE -Wall -Wextra)
  target_compile_options(engine PRIVATE -fwasm-exceptions)
  target_compile_options(engine-browser PRIVATE -fwasm-exceptions)
  target_link_options(engine-browser PRIVATE
    -lembind -fwasm-exceptions -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node
    -sALLOW_MEMORY_GROWTH --emit-tsd engine.d.ts)
  return()
endif()

add_executable(season-sim cli/main.cpp)
target_link_libraries(season-sim PRIVATE engine)
target_compile_options(season-sim PRIVATE -Wall -Wextra -Wpedantic)

add_executable(accuracy-test cli/accuracy.cpp)
target_link_libraries(accuracy-test PRIVATE engine)
target_compile_options(accuracy-test PRIVATE -Wall -Wextra -Wpedantic)

add_executable(engine-bench bench/main.cpp)
target_link_libraries(engine-bench PRIVATE engine)

include(CTest)
if(BUILD_TESTING)
  include(FetchContent)
  FetchContent_Declare(googletest
    URL https://github.com/google/googletest/archive/refs/tags/v1.15.2.zip
    URL_HASH SHA256=f179ec217f9b3b3f3c6e8b02d3e7eda997b49e4ce26d6b235c9053bec9c0bf9f
    DOWNLOAD_EXTRACT_TIMESTAMP ON)
  set(INSTALL_GTEST OFF)
  set(BUILD_GMOCK OFF)
  FetchContent_MakeAvailable(googletest)

  add_executable(engine-tests
    tests/accuracy_test.cpp
    tests/changes_test.cpp
    tests/match_impact_test.cpp
    tests/replay_test.cpp
    tests/results_test.cpp
    tests/schedule_test.cpp
    tests/simulator_test.cpp
    tests/strength_test.cpp
    tests/table_test.cpp
    tests/what_if_test.cpp)
  target_link_libraries(engine-tests PRIVATE engine GTest::gtest_main)
  include(GoogleTest)
  gtest_discover_tests(engine-tests)
endif()
