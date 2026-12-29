Feature: Keys in square brackets
  Wherever Lightlag names a control to its captain, the control stands in square brackets:
  "[F] Dock at Port Belith", "Undock [Esc]", "Press [J] to jump." A captain no longer has to
  work out whether a capital letter in a sentence is a key or a word, and a hint reads the same
  way on the flight view, on a button, in a notice, and in How to play. With the brackets came
  plainer words for what a few of those controls do. This story was written after both were
  built, as two-looks was: David wrote the changes himself, in his pull requests 6 and 7, and
  the story says what the game does with them in it. It changes no rule of play: no price, no
  distance, no day, and no saved career is touched.

  The brackets. A key ([F], [Esc], [Tab], [Space], [Shift], [Home], [←]), a mouse control
  ([Left click], [Wheel]), and a gamepad button ([A], [LB], [View], [D-pad], [Left stick])
  each stand in brackets of their own, so 2 keys are 2 pairs of brackets: "[W] [A] [S] [D]",
  "[Q] and [E]", "[View] + [D-pad]". What she does with a control is a plain word: she drags,
  clicks, presses, and holds. A key that a button answers to follows the button's words
  ("Gate map [M]", "Continue to dock [Enter]"), and the tabs of the docked screen are numbered
  [1] to [7]. No text names a key in round brackets, as "Gate map (M)" did, or bare, as "Press
  J" did.

  The controls in her hands. The hints of the flight view, its prompt, and the notices that
  flight posts name the key until a gamepad is used, the gamepad's button from then on, and
  the key again at the next key she presses, as gamepad.feature has it: "[F] Dock at" becomes
  "[A] Dock at". A gamepad's combination is its buttons, each in its own brackets, joined by a
  plus sign: "[View]+[↑] Toggle tactical HUD", and never "[View+↑]".

  Boarding. F docks, lands, and boards, and has done since the keys were laid out. The scan of
  a derelict said "Board with E", and E boards nothing: it strafes. The scan now ends "Board
  with [F]."

  The foot of the flight view. The hints stand in 3 rows at the lower right, where there were
  2: the HUD row (the transponder always, and the tactical and mining HUDs once fitted), then
  the gate map, the console, the destination, and the autopilot, then hail, scan, gravitic
  assist, target, and menu. Each hint is the control and then what it does, with a capital:
  "[N] Cycle destination". A gamepad has no button for gravitic assist, so its third row names
  none. The rows are held clear of the ship's readouts at the lower left and of the prompt
  above them, on a window 800, 1,024, or 1,366 pixels wide, on keys and on a gamepad: a row
  too long for its room is drawn narrower, and is never drawn over its neighbours.

  The words. A captain picks a "destination" where she had a "nav target"; the docked screen
  has a "Contracts" tab where it had "Jobs", as the console's page was already called; the
  buttons that open the map say which map, "Show on gate map"; a switch is something she
  toggles; and headings and buttons are in sentence case, "Gate network" and "Whole galaxy
  [Tab]". The table in "The words that changed" has each of them with its place.

  The rules this story adds or changes. None is a rule of play: all 10 are about what the game
  says and where it draws it. Each is the title of a unit test. Rules 1, 3, and 7 to 10 need
  the page and are in tests/unit/gui-keys-in-brackets.test.js; rules 2 and 4 to 6 are in
  tests/unit/keys-in-brackets.test.js, which loads js/flight and no page, and reads the scripts
  as text for rules 2 and 6.
    1. Every key, mouse control, and gamepad button that How to play lists stands in square
       brackets, and so does the key of every button that answers to one: [M], [Esc], [Enter],
       [Tab], and the tabs' [1] to [7].
    2. No text in a script under js/ names a key alone in round brackets, or bare after
       "press", "hold", or "with": a key is 1 capital letter, 1 digit, Esc, Escape, Enter, Tab,
       Space, Shift, Home, or an arrow, and neither a comment nor what stands between ${ and }
       is text.
    3. A hint of the flight view names the key until a gamepad is used, the gamepad's button
       from then on, and the key again at the next key pressed: [F] becomes [A], and [M]
       becomes [View]. A people's custom names the hail key in the same way wherever it is
       told.
    4. Each button of a combination stands in brackets of its own, joined by a plus sign:
       [View]+[↑], and never [View+↑].
    5. F is the 1 key that docks, lands, and boards, and the scan of a derelict not yet
       stripped ends "Board with [F]."
    6. Each of the 24 wordings in this story's table reads as the table gives it, and the
       place it stands in no longer reads the old one.
    7. The flight view's hints stand in 3 rows, each ending 14 px from the right edge, on
       lines 46, 30, and 14 px above the foot: the HUDs and the transponder; the gate map, the
       console, the destination, and the autopilot; and hail, scan, gravitic assist, target,
       and menu.
    8. On a gamepad the third row names 4 controls and no gravitic assist, for which a gamepad
       has no button.
    9. The readouts are drawn no wider than the smaller of 500 px and 45% of the window, and a
       row of hints no wider than the window less that and 46 px more, which leaves 14 px
       between them: on a window 800 px wide the readouts end by 378 px and the hints begin
       at 392 px or beyond, on 1,024 px by 478.8 px and at 492.8 px, and on 1,366 px by 518 px
       and at 532 px, on keys and on a gamepad alike.
    10. The top row of hints, in letters 12 px high, lies wholly below the prompt, whose box
        ends 58 px above the foot.

  Background:
    Given Maren Solberg, a new captain in galaxy 21

  Scenario: How to play names every control in square brackets
    Given she has cast off from the capital
    When she presses Escape
    And she opens How to play
    Then every key, mouse control, and gamepad button it lists stands in square brackets
    And none of its text names a key in round brackets, or bare
    And it lists these, among the rest:
      | control                   | what it does                                          |
      | [W] / [↑]                 | Thrust                                                |
      | [Space] / [Left click]    | Fire all weapons                                      |
      | [F]                       | Dock, land, or board                                  |
      | [N]                       | Cycle destination                                     |
      | [Z]                       | Toggle autopilot for the selected destination         |
      | [G]                       | Toggle gravitic assist to show or hide gate markers   |
      | [Wheel] or [+] [−]        | Zoom out to the galaxy, in to your gates, and closer to your neighbours |
      | [LB] [RB]                 | Strafe                                                |
      | [Y] / [Right stick click] | Cycle target / Select nearest hostile                 |
      | [View] + [D-pad]          | [↑] Toggle tactical HUD · [→] Toggle mining HUD · [↓] Toggle transponder |

  Scenario: A button names its key after its words
    Then the footer has a "Gate map [M]" button beside "Undock [Esc]"
    And the tabs of the docked screen are numbered from "[1]" to "[7]"
    When she presses M
    Then the map's heading reads "Gate network"
    And the view button reads "Whole galaxy [Tab]"
    And the side panel has a "Back to port [M]" button at its top

  Scenario: The hints at the foot of the flight view, on keys and on a gamepad
    Given she has cast off from the capital
    And she has a gamepad connected
    When she enters the cheat codes "hud tactical" and "hud mining"
    And she presses Tab
    Then the foot of the flight view has these 3 rows of hints:
      | [T] Toggle tactical HUD · [O] Toggle mining HUD · [P] Toggle transponder             |
      | [M] Gate map · [I] Captain’s console · [N] Cycle destination · [Z] Toggle autopilot  |
      | [H] Hail · [C] Scan · [G] Toggle gravitic assist · [Tab] Cycle target · [Esc] Menu   |
    When she presses Y on the gamepad
    Then the foot of the flight view has these 3 rows of hints:
      | [View]+[↑] Toggle tactical HUD · [View]+[→] Toggle mining HUD · [View]+[↓] Toggle transponder                         |
      | [View] Gate map · [left stick click] Captain’s console · [D-pad down] Cycle destination · [D-pad up] Toggle autopilot |
      | [B] Hail · [D-pad right] Scan · [Y] Cycle target · [Menu] Menu                                                        |

  Scenario: F boards a wreck, and the scan says so
    Given a derelict drifts within eight jumps
    When Maren flies there and stops alongside the wreck
    Then the prompt on screen reads "[F] Board"
    When she scans the wreck
    Then a notice of the flight view ends "life support dead, cargo bay sealed. Board with [F]."
    When she presses E
    Then she is still flying, alongside the wreck
    When she presses F
    Then she is aboard the wreck

  Scenario: The words that changed
    Then each of these reads as given, and its place no longer reads the old words:
      | where                                                        | reads                                                                                     | no longer                                                         |
      | the notice when N picks a place                              | Destination: <place> (<kind>)                                                             | Nav: <place> (<kind>)                                             |
      | the notice when Z finds nothing picked                       | Choose a destination with [N] or plot a route on the gate map [M].                        | Set a nav target first (N, or plot a route on the map).           |
      | the notice when J finds no gate in reach                     | Move closer to a gate to jump.                                                            | No gate in range.                                                 |
      | the same notice, aboard a capital ship                       | Move closer to a gate to jump, or set a hyperdrive target on the gate map [M].            | No gate in range. Set a hyperdrive target on the gate map (M).    |
      | the notice when G turns gravitic assist on                   | Gravitic assist enabled. Gate markers restored.                                           | Gravitic assist on: gates marked.                                 |
      | the notice when G turns it off                               | Gravitic assist disabled. Press [G] to restore gate markers.                              | Gravitic assist off. Good luck finding the gates.                 |
      | the notice when she is too fast to dock                      | Too fast to dock. Hold [S] to match speed with a flip and burn or your forward engine.    | Too fast to dock. Match speed first (S: flip and burn, or your forward engine). |
      | the first day's notice                                       | Dock [F] to trade, find contracts, and hear the news. [M] Gate map · [I] Captain’s console | Dock (F) to trade, find contracts, and hear the news. Press M for the gate map, I for your ship. |
      | the flight view's day line, with gravitic assist off         | Gravitic assist disabled [G]                                                              | gravitic assist OFF (G)                                           |
      | the same line, flying dark                                   | Transponder off [P]                                                                       | TRANSPONDER OFF (P)                                               |
      | the flight view's hyperdrive line, aboard a capital ship     | · [J] Jump away from gates                                                                | (J away from gates)                                               |
      | the flight view's missile line                               | ([X] Fire salvo · [B] Choose missile)                                                     | (X fire, B choose)                                                |
      | the docked screen's fourth tab at the capital                | Contracts                                                                                 | Jobs                                                              |
      | the button beside a contract, and on a star system's entry   | Show on gate map                                                                          | Show on the map                                                   |
      | the gate map's heading, close in                             | Gate network                                                                              | Gate Network                                                      |
      | the gate map's view button                                   | Whole galaxy [Tab], and Gate network [Tab]                                                | Whole Galaxy (Tab), and Gate Network (Tab)                        |
      | the gate map's hyperdrive button, unlit and lit              | Set hyperdrive target, and Hyperdrive target                                              | Set Hyperdrive Target, and Hyperdrive Target                      |
      | a gate's list of far ends, beside a gate too small for her   | Set hyperdrive target                                                                     | Hyperdrive target                                                 |
      | the title screen's button, and that screen's heading         | Advanced world generation                                                                 | Advanced World Generation                                         |
      | the button of the captain's papers                           | Continue to dock [Enter]                                                                  | To the dock (Enter)                                               |
      | the pause menu's button                                      | How to play                                                                               | Controls & how to play                                            |
      | the button beside the cheat codes' box                       | Apply code [Enter]                                                                        | Enter                                                             |
      | the console's heading                                        | Captain’s console                                                                         | Captain's console                                                 |
      | the hint under a gate crossing's summary                     | To skip this pause, open the menu [Esc] and turn off “Pause on gate exit” under Settings. | Paused. This can be turned off in the menu (Esc), under Settings. |

  Scenario: Text written later is held to the brackets
    Then no text in a script under js/ names a key alone in round brackets
    And none names a bare key after "press", "hold", or "with"
    And a comment is not text, and nor is what a script works out between ${ and }

  Scenario Outline: The hints leave the readouts and the prompt clear
    Given a <width> by 700 pixel window
    And she has cast off from the capital
    And she has a gamepad connected
    When she enters the cheat codes "hud tactical" and "hud mining"
    And she parks beside the capital, using <controls>
    Then the prompt on screen reads "<prompt>"
    And the foot of the flight view has 3 rows of hints
    And no row of hints is drawn over the ship's readouts, and 14 pixels or more lie between them
    And no row of hints is drawn over the prompt

    Examples:
      | width | controls    | prompt      |
      | 800   | the keys    | [F] Dock at |
      | 800   | the gamepad | [A] Dock at |
      | 1024  | the keys    | [F] Dock at |
      | 1024  | the gamepad | [A] Dock at |
      | 1366  | the keys    | [F] Dock at |
      | 1366  | the gamepad | [A] Dock at |
