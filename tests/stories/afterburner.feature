Feature: The afterburner
  Shift fires the afterburner: more thrust and a higher top speed, for a heavy drain on
  power (78 a second, three times what it was). Letting go of it doesn't throw away the speed
  it built up: the ship coasts on above its normal top speed until thrust against its course
  sheds it.

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she has cast off from the capital

  Scenario: Letting go of the afterburner keeps the speed
    When she holds W and Shift until she is well past her normal top speed
    And she lets go of Shift but keeps holding W for 2 seconds
    Then she is still going just as fast
    When she lets go of W and coasts for 2 seconds
    Then she is still going just as fast

  Scenario: The afterburner drains power three times as fast
    When she holds W and Shift for half a second with full power
    Then the afterburner has drawn about 39 power
