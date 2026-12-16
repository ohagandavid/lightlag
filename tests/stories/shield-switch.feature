Feature: Switching the shields off and on
  K switches the shields off and on. Switched off, the shields drop to nothing and draw no power
  at all, leaving the whole reactor to the guns and the afterburner. Switching them back on costs
  60 power at once to start the emitters (15 on a capital ship), and they then charge from nothing
  in the usual way. With less than that in store they stay off and say how much they need. The
  HUD's Shields bar reads "Shields off" while they are off. Docking starts them again for free.

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she has cast off from the capital

  Scenario: Switching the shields off empties them and stops their draw
    Given her shields are down to half and her power is full
    When she presses K
    Then her shields are at nothing and switched off
    When she coasts for 2 seconds out of the fight
    Then her shields are at nothing and switched off
    And her shields have drawn no power
    And the Shields bar reads "Shields off"

  Scenario: Switching the shields on costs 60 power to start them
    Given her shields are switched off and her power is full
    When she presses K
    Then her shields are switched on
    And starting them has cost 60 power
    When she coasts for 2 seconds out of the fight
    Then her shields have climbed

  Scenario: Without enough power the shields won't start
    Given her shields are switched off and her power is down to 40
    When she presses K
    Then her shields are at nothing and switched off
    And her power is still 40
    And she is told the shields need 60 power to start

  Scenario: Docking starts the shields again
    Given her shields are switched off and her power is full
    When she docks at the capital
    Then her shields are switched on and full
