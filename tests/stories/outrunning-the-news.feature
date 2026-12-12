Feature: Outrunning the news
  No signal is faster than a ship. News rides in cargo holds and waits at every
  station for the next ship out, so each system lives in its own out-of-date world,
  and a captain who leaves the moment he hears something arrives ahead of it.

  Background:
    Given Tomas Reyes, a new captain in galaxy 11

  Scenario: A famine at home is not yet news six jumps away
    Given Tomas has cast off from the capital
    When a famine breaks out in his home system
    Then the home system knows of it at once
    But the system with the longest lightlag within six jumps, more than ten days away, has not heard
    And that system hears of the famine the moment the lightlag has passed, and not before

  Scenario: Fresh news is worth money in a cantina
    Given a festival began a week ago in a system more than 20 days of lightlag away
    And Tomas carries word of it
    When he docks at the capital's O'Neill cylinder and tells the news in its cantina
    Then the capital knows about the festival
    And he is paid at least 100 credits for it

  Scenario: A border war exists only where the news has reached
    Given Tomas has cast off from the capital
    And two governments share a border near the capital
    When war breaks out on that border
    Then the border system is at war at once
    But a far-off system still believes in the peace
    And the far-off system goes to war once the lightlag has passed
    When a peace treaty is signed on the border
    Then the border system is at peace
    But the far-off system fights on
    When a captain brings the far-off system word of the treaty
    Then the far-off system is at peace too

  Scenario: News keeps happening, and old news fades
    Given Tomas has cast off from the capital
    When 400 days pass
    Then more than 20 and fewer than 400 pieces of news are going around
    And nothing older than 250 days is still talked about
    And Tomas remembers little news that is no longer going around

  Scenario: Days in the throat of a gate, with the crew fed and paid for each one
    Given Tomas has 5,000 credits, 40 crates of food staples and 3 transit wards
    And he has cast off from the capital
    When he jumps through the gate to the first neighbouring system
    Then he arrives after exactly the days the link takes
    And his deckhand was paid 5 credits for each of those days
    And the crew ate one crate of food a day
    And the captain's log has one entry for the crossing, giving both systems, the days, the arrival day, the wages and the rations eaten

  Scenario: A captain who leaves at once arrives ahead of the news
    Given Tomas carries plenty of food and 3 transit wards
    And he has cast off from the capital
    And he waits at the gate where a ship most outruns the news within four jumps
    When news breaks there and he jumps at once
    Then he arrives before the news does
    And the news catches up with him only once the gap has passed
    And nowhere within four jumps does news travel faster than a ship

  Scenario: A gate crossing plays out slowly enough to read, then waits for the captain
    Given Tomas has 3 transit wards
    And he has cast off from the capital
    And he is lined up at the gate to the first neighbouring system
    When he presses J
    Then he is in the throat of the gate
    And pressing J again changes nothing
    When the crossing plays out
    Then the new system appeared behind the tunnel within 1 second
    And the crossing took between 5 and 6 seconds of frames, as long as the animation
    And the tunnel alone lasted at least 3 seconds, long enough to read the readout
    And a summary of the crossing waits on the far side, with the world held still
    When he presses Enter
    Then he is flying in the new system

  Scenario: News happens within reach, and wars break out between neighbours
    When the galaxy makes 300 pieces of news
    Then all of it happens within six jumps of Tomas
    And every war and treaty is between two different governments
    And at least one war breaks out

  Scenario: Even far away, news never outruns a ship
    Then more than 50 systems lie within ten jumps
    And news reaches every one of them later than a ship could
