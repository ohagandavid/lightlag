Feature: Screens and drawing check themselves
  So that Claude opens a picture only when something on it changed, every screen is
  compared with an approved baseline, and the canvas notices drawing mistakes in every
  story, not only on the screens. The baseline stories use a made-up market picture,
  so they run without a browser.

  # Part 1: approved baselines for the screens

  Scenario: An unchanged screen passes without anyone looking at it
    Given the "market" screen has an approved baseline
    When the screens are photographed again with nothing changed
    Then the "market" screen matches its baseline
    And no diff picture is written for it

  Scenario: A changed screen is flagged with a small diff picture
    Given the "market" screen has an approved baseline
    When the market panel is drawn a little lighter
    Then the run fails, saying the "market" screen changed and by what share of its pixels
    And a diff picture cropped to the changed area is written to tests/out/diffs/market.png
    And the contact sheet shows the changed screens first

  Scenario: A new screen is reported once, then accepted as its baseline
    Given a screen with no baseline
    When the screens are photographed
    Then it is reported as new, to be looked at once
    And "--accept <name>" makes the current picture its baseline

  # Part 2: a canvas that notices slips, in every story

  Scenario: A ship with no position is caught without a picture
    Given Ilse Varga, a new captain in galaxy 21
    When a Kesh trader nearby loses its position to NaN
    Then the story fails, naming the drawing call that got NaN

  Scenario: Text on the canvas that reads "undefined" is caught
    Given Ilse Varga, a new captain in galaxy 21
    When a station's name is missing as she flies past it
    Then the story fails, quoting the text drawn on the canvas

  Scenario: A circle with a negative size is caught before a browser throws
    Given Ilse Varga, a new captain in galaxy 21
    When a planet's radius is drawn below zero
    Then the story fails, naming the drawing call with the negative radius
