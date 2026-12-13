Feature: Playing with a gamepad
  Lightlag can be played start to finish with a gamepad and no keyboard or mouse, so it can be
  played on a phone clipped into a controller such as the GameSir G8. Any controller that the
  browser reports in the standard layout works. Buttons are named the Xbox way (A at the
  bottom, B on the right, X on the left, Y at the top), as on the G8. Keyboard and mouse work as
  before, and the two can be used at once.

  In flight:
    Left stick       turn (left and right), thrust (up), back off or flip and burn (down)
    Right trigger    thrust; the further it is pulled, the harder the drive pushes
    Left trigger     back off along the nose, or flip and burn (as S)
    Right stick      strafe left and right (as Q and E); up and down zoom
    A (hold)         fire
    X                missile salvo          D-pad left    change missile kind
    Y                dock, land, board or jump; with nothing in reach, start the hyperdrive
    B                hail                   D-pad right   scan
    LB (hold)        afterburner            D-pad up      autopilot on or off
    RB               next target            D-pad down    next nav target
    Right stick in   nearest hostile        Left stick in ship screen
    View             gate map               Menu          pause menu

  Docked, and in every panel and menu, a bright outline marks the chosen button. The D-pad or
  the left stick moves it to the nearest button that way, A presses it, B goes back (undocks,
  leaves, or closes the panel), LB and RB change tabs, and the right stick scrolls the panel.

  On the gate map the left stick turns the view and the right stick zooms in and out (up and
  down) or rolls it (left and right). The D-pad moves the selection to the nearest system that
  way on the screen. A plots a route there, X makes it the hyperdrive target, Y switches between
  the gate network and the whole galaxy, and B or View closes the map.

  The stick ignores a dead zone of 20% so a worn stick doesn't drift. Once the gamepad has been
  used, the game's hints name its buttons ("Press Y to dock") instead of keys, until a key is
  pressed again. How to play lists the gamepad controls.

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she has a gamepad connected

  Scenario: Starting a career with only a gamepad
    Given she is at the title screen
    When she presses A on the gamepad until a career has begun
    Then she is docked at the capital

  Scenario: Undocking, flying and docking again
    When she presses B on the gamepad
    Then she is flying
    When she pulls the right trigger all the way for 2 seconds
    Then she has moved off at speed
    When she flies back to the capital and presses Y on the gamepad
    Then she is docked at the capital

  Scenario: A half-pulled trigger pushes half as hard
    Given she has cast off from the capital
    When she pulls the right trigger halfway for a second
    Then she is going about half as fast as with the trigger pulled all the way

  Scenario: The left stick turns the ship, and a slight drift does nothing
    Given she has cast off from the capital
    When she rests the left stick 15% to the right for a second
    Then the ship has not turned
    When she pushes the left stick all the way right for a second
    Then the ship has turned to the right as fast as with D held

  Scenario: Fighting with the gamepad
    Given she has cast off with no translator, crew or facilities
    And an angry human trader is 400 metres away
    When she presses RB on the gamepad
    Then the trader is her target
    When she holds A on the gamepad for a second
    Then her guns have fired

  Scenario: Moving through the dock with the D-pad
    When she presses RB on the gamepad twice
    Then the third tab is open
    When she presses down on the D-pad
    Then the outline has moved to a button below where it was
    When she presses A on the gamepad
    Then that button has been pressed

  Scenario: The gate map with the gamepad
    Given she has cast off from the capital
    When she presses View on the gamepad
    Then the gate map is open
    When she presses right on the D-pad
    Then a system to the right of her own on the screen is selected
    When she presses A on the gamepad
    Then a route to that system is plotted
    When she presses B on the gamepad
    Then she is flying

  Scenario: Hints name the gamepad's buttons once it is used
    Given she has cast off from the capital
    When she presses RB on the gamepad
    And she flies up to the capital
    Then the game says "Y to dock"
    When she presses Tab
    And she flies up to the capital again
    Then the game says "F to dock"

  Scenario: The pause menu from the gamepad
    Given she has cast off from the capital
    When she presses Menu on the gamepad
    Then the pause menu is open
    When she presses B on the gamepad
    Then she is flying
