Feature: Outfitting
  Outfitters sell upgrades, weapons and facilities; shipyards sell hulls and take the
  old one in trade. Fittings move to the new hull if they fit.

  Background:
    Given Jun Park, a new captain in galaxy 3
    And he docks at the capital's O'Neill cylinder
    And he has 1,000,000 credits

  Scenario: Upgrades, weapons, facilities and a new hull
    When he buys armor plating, engines, a cargo pod, crew quarters and an env-suit locker at the outfitter
    Then his hull, thrust, hold, berths and environment tolerance have all improved
    And the hold grew by 10 crates, the berths by 2 and the environment tolerance by 1
    When he tries to fit a mass driver
    Then it does not fit, as a Wren Skiff has only one hardpoint
    When he buys a Pelican Hauler at the shipyard
    Then he flies a Pelican Hauler with an 80-crate hold
    And his env-suit locker came with him

  Scenario: Fittings that outdraw the reactor
    Given his ship draws no more power than its reactor makes
    When he fits a Guild Pathfinder with the best shields and engines and six facilities
    Then its systems run below full efficiency
    When he upgrades the reactor all the way at the outfitter
    Then its systems run more efficiently
