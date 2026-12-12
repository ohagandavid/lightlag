Feature: The long haul
  A restless captain flies at random through system after system: thrusting, turning,
  firing, hailing, scanning, docking to trade, losing the ship and flying on. Nothing may
  throw, no number may turn into NaN, and nothing may pile up without end.
  SOAK_JUMPS=n overrides how many systems each captain crosses.

  Scenario Outline: A restless captain crosses <jumps> systems of galaxy <seed>
    Given a restless captain in galaxy <seed>, <galaxy> of <stars> stars
    When they fly at random through <jumps> systems
    Then nothing went wrong along the way
    And they charted more than three systems and docked at least once

    Examples: Every run
      | seed | galaxy                    | stars       | jumps |
      | 1    | a barred spiral           | a trillion  | 25    |
      | 2    | a young irregular galaxy  | 10 thousand | 25    |
      | 3    | an ancient elliptical     | 200 billion | 25    |

    @long
    Examples: The long haul, with --soak
      | seed | galaxy                    | stars       | jumps |
      | 1    | a barred spiral           | a trillion  | 60    |
      | 2    | a young irregular galaxy  | 10 thousand | 60    |
      | 3    | an ancient elliptical     | 200 billion | 60    |
      | 4    | a spiral                  | 200 billion | 60    |
      | 5    | a barred spiral           | a trillion  | 60    |
      | 6    | a young irregular galaxy  | 10 thousand | 60    |
      | 7    | an ancient elliptical     | 200 billion | 60    |
      | 8    | a spiral                  | 200 billion | 60    |
      | 9    | a barred spiral           | a trillion  | 60    |
      | 10   | a young irregular galaxy  | 10 thousand | 60    |
