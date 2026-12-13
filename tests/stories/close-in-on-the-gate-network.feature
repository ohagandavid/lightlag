Feature: Zooming in close on the Gate Network
  The Gate Network view fits all the systems within seven jumps on the screen, about forty
  light-years round the captain's own system, so on a large screen her nearest neighbours
  sit in a tight knot in the middle. Past that view the wheel and + now keep zooming in, a
  quarter closer each notch, until the view reaches just past her farthest gate neighbour
  (a quarter beyond it, and never closer than 5 light-years round her). That limit is set in
  light-years, not pixels, so every screen shows the same neighbourhood at full zoom, and a
  big screen spreads it out over more of the glass. The map stays centred on her own system.

  Background:
    Given Ines Okafor, a new captain in galaxy 5
    And she has cast off from the capital

  Scenario: The wheel zooms in past the whole Gate Network
    Given a 2560 by 1440 pixel window
    When she opens the map
    And she rolls the wheel in until the map stops zooming
    Then the map shows a quarter beyond her farthest gate neighbour round her own system
    And every system she can reach through one gate is on the map, the farthest near its edge
    And the scale bar reads fewer light-years than in the Gate Network view
    And her own system is still at the centre of the map
    And clicking one of her gate neighbours selects it in the side panel

  Scenario: Full zoom shows the same neighbourhood on any screen
    When she zooms the map all the way in on a 1280 by 720 window and on a 2560 by 1440 window
    Then both show the same light-years round her own system
    And on the larger window her neighbours sit twice as far apart on the screen

  Scenario: The + and − keys zoom the same way as the wheel
    When she opens the map and presses + until the map stops zooming
    Then the map is at full zoom, as with the wheel
    When she presses − once
    Then the map zooms out a step, still in the Gate Network

  Scenario: Zooming back out goes through the Gate Network to the whole galaxy
    Given she has zoomed the map all the way in
    When she rolls the wheel out, notch by notch
    Then the map comes back out to the whole Gate Network first
    And then fades out to the whole galaxy, as before

  Scenario: Tab leaves from any zoom and comes back to the whole Gate Network
    Given she has zoomed the map all the way in
    When she presses Tab
    Then the map glides out to the whole galaxy
    And the view button reads "Gate Network (Tab)"
    When she presses Tab again
    Then the map glides back in to the whole Gate Network, not zoomed in

  Scenario: The map remembers how close she zoomed
    Given she has zoomed the map all the way in
    When she closes the map and opens it again
    Then it is still at full zoom
