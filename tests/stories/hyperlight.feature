Feature: Hyperlight
  Hyperlight is the one signal faster than light: every inhabited system beams its news
  out at 10 days a light-year. That is far slower than a ship crossing gates, so a captain
  who leaves at once still beats it. But it never stops, so news reaches every system in
  the end, even systems no ship visits. News that has grown old is worth nothing to anyone.
  Capital ships' hyperdrives cross space at the same 10 days a light-year.

  Background:
    Given Wendell Achebe, a new captain in galaxy 11
    And he has cast off from the capital

  Scenario: News that no ship carries still arrives by hyperlight
    Given a system that ships reach more than 60 days after news breaks at the capital
    When a famine breaks out at the capital
    Then that system has not heard of it before the hyperlight days have passed
    But it hears of it once 10 days a light-year have passed, though no ship has carried it

  Scenario: Ships still beat hyperlight nearby
    Then within ten jumps of the capital, news by ship arrives sooner than by hyperlight
    And a captain who leaves at once arrives sooner than both

  Scenario: Fresh news pays, old news is worth nothing
    Given a festival began a week ago in a system more than 20 days of lightlag away
    And Wendell carries word of it
    When he tells the news in the capital's cantina
    Then he is paid at least 100 credits for it
    Given a festival began 90 days ago in a system more than 120 days of lightlag away
    And Wendell carries word of it
    When he docks at the capital's O'Neill cylinder
    Then the cantina will not buy it, because the news is too old to be worth anything

  Scenario: A hyperdrive jump takes as long as a hyperlight signal
    Given he flies a Concord Fleet Carrier
    When he jumps by hyperdrive to a system 8 light-years away
    Then the jump takes about 80 days, as long as hyperlight takes to cross the same distance
