Feature: Orbit contrails
  Everything in a system is moving. Moons and the stations that circle planets and
  moons swing round quickly, and the planets and the great stations creep round their
  star. Each leaves a faint contrail along its orbit, brightest where the body is now and
  fading to nothing behind it, so a captain can see at a glance which way things are going.

  Scenario Outline: Moons and the stations around worlds trail contrails behind them
    Given Mara Okafor, a new captain in galaxy <galaxy>
    When she casts off and looks around
    Then every moon and every station circling a planet or moon in her system trails a contrail
    And each contrail lies on its orbit, starts at the body and runs back against its motion
    And each contrail fades from the body to nothing at its tail

    Examples:
      | galaxy |
      | 1      |
      | 21     |

  Scenario: Planets and the stations circling the star creep round it, and leave contrails too
    Given Mara Okafor, a new captain in galaxy 21
    When she casts off and flies for a day
    Then every planet in her system has moved along its orbit round the star
    And every planet and every station circling the star trails a contrail along its orbit, behind its motion
    And no contrail is longer than a quarter of its orbit

  Scenario: A contrail follows its body as it moves
    Given Mara Okafor, a new captain in galaxy 1
    When she casts off and flies for a day
    Then every contrail still starts at its body
