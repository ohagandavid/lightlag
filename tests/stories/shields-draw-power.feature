Feature: Shields draw power
  Recharging shields now takes power from the same store as the afterburner, the guns, and the
  flak. Each point of shield costs 2 power (a quarter of that on a capital ship, whose emitters run
  off its power plant), so a new Wren Skiff spends about 10 of its 18 power a second while its
  shields climb. Shields take only what is left after the guns and the afterburner have fired, and
  with the store empty they charge no faster than the reactor refills it. Crossing a star, or a
  fight on the afterburner, leaves a ship slow to recover. Shields still charge for free in dock.
  (A Skiff's stock shields draw less than its reactor makes, so the scenarios that drain the
  store fit top-level Shield Emitters, whose charging outruns the reactor.)

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she has cast off from the capital

  Scenario: Recharging shields costs power
    Given her shields are down to half and her power is full
    When she coasts for 2 seconds out of the fight
    Then her shields have climbed
    And she has spent about 2 power for each point of shield

  Scenario: Full shields cost nothing
    Given her shields are full and her power is down to half
    When she coasts for 2 seconds out of the fight
    Then her power has refilled at the reactor's full rate

  Scenario: With no power left, shields charge only as fast as the reactor refills
    Given her shield emitters are at the top level
    And her shields are down to nothing and her power is empty
    When she coasts for 2 seconds out of the fight
    Then her shields have climbed at about half a point for each power the reactor made
    And her power is still close to empty

  Scenario: The afterburner starves the shields
    Given her shields are down to half and her power is full
    When she holds W and Shift until her power runs out
    Then her shields have not climbed while the afterburner burned

  Scenario: A sputtering afterburner still comes before the shields
    Given her shields are down to nothing and her power is full
    When she holds W and Shift for 4 seconds
    Then her shields have not climbed while she held the afterburner
    And the afterburner fires again each time the reactor has made 5 power

  Scenario: A star crossing leaves her slow to recover
    Given her shield emitters are at the top level
    When she flies through the edge of the star until her shields are gone
    And she coasts for 2 seconds out of the fight
    Then her power is lower than when she went in
    And the Power bar reads "Shields charging"

  Scenario: Shields still charge after the game is reloaded
    Given her shields are down to half and her power is full
    And her last hit came an hour into a session before she reloaded the game
    When she flies on for 2 seconds with nothing about
    Then her shields have climbed
