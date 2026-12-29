Feature: Playing with a gamepad
  Lightlag can be played start to finish with a gamepad and no keyboard or mouse, so it can be
  played on a phone clipped into a controller such as the GameSir G8. Any controller that the
  browser reports in the standard layout works. Buttons are named the Xbox way (A at the
  bottom, B on the right, X on the left, Y at the top), as on the G8. Keyboard and mouse work as
  before, and the two can be used at once.

  In flight:
    Left stick       turn (left and right); push up to thrust, harder the further it goes;
                     pull down to back off, or flip and burn (as S)
    LB and RB        strafe left and right (as Q and E)
    Right trigger    fire the guns (hold)
    Left trigger     afterburner (hold)
    A                dock, land, board or jump; with nothing in reach, start the hyperdrive
    B                hail                   D-pad up      autopilot on or off
    X                missile salvo          D-pad down    next destination
    Y                next target            D-pad left    change missile kind
    Right stick      zoom (up and down)     D-pad right   scan
    Right stick in   nearest hostile        Left stick in ship screen; docked, the Encyclopedia
                                                          Galactica; on the gate map, the entry of the
                                                          system picked
    View             gate map, in flight    Menu          pause menu
                     and docked

  Docked, and in every panel and menu, a bright outline marks the chosen button. The D-pad or
  the left stick moves it to the nearest button that way, A presses it, B goes back (undocks,
  leaves, or closes the panel; in the Encyclopedia Galactica, one step Back; on the gate map over
  the dock, back to port), LB and RB change tabs, and the right stick scrolls the panel.

  On the gate map the left stick turns the view and the right stick zooms in and out (up and
  down) or rolls it (left and right). The D-pad moves the selection to the nearest system on the
  view that way on the screen, every system she has visited among them, and when none lies further
  that way, to the nearest arrow lying further that way (the way back, the target, and the system picked). A plots a route there, RB adds the system picked to the route, X makes it
  the hyperdrive target, Y switches between the gate network and the whole galaxy, and B or View
  closes the map. The map opens over the dock as it does in flight, and there B or View puts her
  back on the tab she left, still docked.

  The stick ignores a dead zone of 20% so a worn stick doesn't drift. Once the gamepad has been
  used, the game's hints name its buttons ("Press [A] to dock") instead of keys, until a key is
  pressed again. How to play lists the gamepad controls.

  Background:
    Given Rosa Quint, a new captain in galaxy 3
    And she has a gamepad connected

  Scenario: Starting a career with only a gamepad
    Given she has opened New game from the pause menu
    When she presses A on the gamepad until a career has begun
    Then she is docked at the capital

  Scenario: Undocking, flying and docking again
    When she presses B on the gamepad
    Then she is flying
    When she pushes the left stick all the way up for 2 seconds
    Then she has moved off at speed
    When she flies back to the capital and presses A on the gamepad
    Then she is docked at the capital

  Scenario: The stick pushed halfway up thrusts half as hard
    Given she has cast off from the capital
    When she pushes the left stick halfway up for a second
    Then she is going about half as fast as with the stick pushed all the way

  Scenario: Strafing on the shoulder buttons
    Given she has cast off from the capital
    And she enters the cheat code "hull bollard"
    When she holds RB on the gamepad for a second
    Then she is sliding to the right without having turned
    When she holds LB on the gamepad for two seconds
    Then she is sliding to the left without having turned

  Scenario: The afterburner on the left trigger
    Given she has cast off from the capital
    When she pushes the left stick all the way up and holds the left trigger until she is well past her normal top speed
    Then the afterburner has drawn power

  Scenario: The left stick turns the ship, and a slight drift does nothing
    Given she has cast off from the capital
    When she rests the left stick 15% to the right for a second
    Then the ship has not turned
    When she pushes the left stick all the way right for a second
    Then the ship has turned to the right as fast as with D held

  Scenario: Fighting with the gamepad
    Given she has cast off with no translator, crew or facilities
    And an angry human trader is 400 metres away
    When she presses Y on the gamepad
    Then the trader is her target
    When she holds the right trigger for a second
    Then her guns have fired

  Scenario: Moving through the dock with the D-pad
    When she presses RB on the gamepad twice
    Then the cantina tab is open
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
    When she presses Y on the gamepad
    And she parks beside the capital
    Then the prompt on screen reads "[A] Dock at"
    When she presses Tab
    Then the prompt on screen reads "[F] Dock at"

  Scenario: The pause menu from the gamepad
    Given she has cast off from the capital
    When she presses Menu on the gamepad
    Then the pause menu is open
    When she presses B on the gamepad
    Then she is flying
