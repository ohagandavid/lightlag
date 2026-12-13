Feature: The hyperdrive target button
  A captain with a hyperdrive picks where to jump on the gate map. Next to "Plot route here"
  the side panel has a "Set Hyperdrive Target" button. Clicking it makes that system the
  hyperdrive target, and the button turns into "Hyperdrive Target" in another colour, so
  the button, not the system's status, shows which system is the target.

  Background:
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital

  Scenario: Setting the target with the button
    Given she flies a Concord Fleet Carrier
    When she opens the map and selects a system she has no gate to
    Then a "Set Hyperdrive Target" button sits next to "Plot route here"
    And the system's status does not say "target"
    When she clicks "Set Hyperdrive Target"
    Then that system is her hyperdrive target
    And the button reads "Hyperdrive Target" in a different colour
    And the system's status still does not say "target"

  Scenario: Only the target system shows the lit button
    Given she flies a Concord Fleet Carrier
    And she has set a hyperdrive target on the map
    When she selects another system
    Then its button reads "Set Hyperdrive Target" in the normal colour
    When she clicks it
    Then the new system is her hyperdrive target
    And the old system's button reads "Set Hyperdrive Target" again

  Scenario: No button without a hyperdrive
    Given she flies her starting ship, which has no hyperdrive
    When she opens the map and selects a system she has no gate to
    Then there is no hyperdrive target button, only "Plot route here"
