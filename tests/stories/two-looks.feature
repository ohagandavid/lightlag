Feature: Two looks
  Lightlag can be drawn in 2 looks. Astra is the detailed one: worlds with weather, seas, and
  a night side, suns with a grain and a corona, gas and dust across the far sky, hulls with
  plating, and a title screen with a ringed ice giant and its moon. Classic is the look the game
  was born with. A captain chooses between them and may change her mind at any moment, and
  nothing that happens to her depends on the choice. This story was written after the look was
  built: it says what the game does and changes none of it.

  Choosing. A browser that holds no choice shows Astra. The title screen and the Settings of the
  Esc menu each carry a control, "Graphics", with 2 buttons, "Classic" and "Astra", and a press
  on either takes effect at once: the screen stays open, what she had typed stays typed, and the
  view behind a paused game is drawn again in the new look. In flight the L key switches too, and
  a notice says "Graphics · Classic" or "Graphics · Astra", each notice taking the place of the
  last. A held L switches once. L does nothing on the title screen, over her papers, in any panel,
  at the dock, on the gate map, in the throat of a gate, or after her ship is lost. How to play
  lists it: "Switch graphics between Classic and Astra in flight".

  Whose choice it is. The choice is the browser's and not the captain's. The browser keeps it
  under the name lightlag.graphics, as the word "classic" or "astra", and any other word there,
  or none, or a store the game may not read, means Astra. It is no part of the career: switching
  leaves the career as it was, and a saved game holds no word of it, so a save made in one look
  loads in the other.

  What it cannot change. The look is only paint. Astra takes its patterns from noise of its own,
  seeded by the thing it paints, and never from the dice the flight rolls. So the same flight,
  drawn in either look, leaves the same career, the same ships in the same places, and the same
  next roll.

  How Astra paints. A world's surface is painted from its kind and its seed, so it is the same
  picture every time and no two worlds of a kind are alike. It is painted once, the first time
  the world is drawn, between 96 and 896 pixels across by the world's size, and kept. So are the
  far sky's gas, the shadow that makes a night side, a set of rings, and the face of a sun, of
  which each of the 10 classes of sun has 1 that all its suns share. At most 24 such pictures
  are kept: the 25th takes the place of the one longest undrawn. Classic paints none of them. A
  world's lit side faces the centre of its system, where its sun or suns stand, in both looks,
  and a rogue planet, which has no sun, has no lit side and is drawn dark all round.

  Everything in both looks. Classic is no longer what a captain sees first, so nothing but this
  story keeps it drawn. Each look must draw every kind of thing the game has with nothing the
  canvas would refuse (a number that is not a number, a circle with no size) and no error: the
  11 kinds of sun, the neutron star, the white dwarf, the brown dwarf, and the black hole among
  them; the 9 kinds of planet, one of them ringed and one settled; a rogue planet; the 10 kinds
  of structure, from a station to a gate, with a derelict among them; an asteroid belt; a ship
  of each of the 18 outlines, the Void-ray and the Lithovore among them, with its engines lit;
  a fight; a crossing; the gate map; and the title screen. The unit tests draw on a canvas that
  hands the painters real pixels, so that Astra's surfaces are painted in full and not skipped.

  The rules this story adds or changes. All of them are the GUI's and the renderer's, which need
  the page, so their unit tests load it. Rules 1 to 6 are titles of unit tests in
  tests/unit/gui-graphics.test.js, beside the 3 tests that came with the look, and rules 7 to 12
  are titles of unit tests in tests/unit/gui-astra.test.js.
    1. A browser that holds no choice, or holds any word but "classic", or may not be read, shows
       Astra.                                                         (gui-graphics.test.js)
    2. The title screen and the Settings of the Esc menu each offer Classic and Astra, and a
       press takes effect at once, leaves the screen open, and keeps what was typed.
                                                                      (gui-graphics.test.js)
    3. L in flight switches the look and says "Graphics · Classic" or "Graphics · Astra", each
       notice replacing the last, and a held key switches once.       (gui-graphics.test.js)
    4. L does nothing on the title screen, over the papers, in a panel, at the dock, on the gate
       map, in a gate, or after the ship is lost.                     (gui-graphics.test.js)
    5. The browser keeps the choice as "classic" or "astra" under lightlag.graphics, and neither
       the career nor a saved game holds it.                          (gui-graphics.test.js)
    6. The same flight of 45 frames, drawn in either look, leaves the same career, the same
       positions, and the same next roll of the dice.                 (gui-graphics.test.js)
    7. A world's surface is painted from its kind and its seed: painted twice it is the same
       picture, and 2 worlds of one kind with different seeds differ.    (gui-astra.test.js)
    8. A surface is painted once, the first time it is drawn, and drawn from the kept picture
       after that.                                                       (gui-astra.test.js)
    9. At most 24 painted surfaces are kept, and the 25th takes the place of the one longest
       undrawn.                                                          (gui-astra.test.js)
    10. Classic paints none of Astra's surfaces.                         (gui-astra.test.js)
    11. A world's lit side faces the centre of its system in both looks, and a rogue planet has
        no lit side.                                                     (gui-astra.test.js)
    12. Each look draws the 11 kinds of sun, the 9 kinds of planet, a ringed planet, a settled
        planet, a rogue planet, the 10 kinds of structure, a belt, the 18 ship outlines, a
        fight, a crossing, the gate map, and the title screen with nothing the canvas would
        refuse and no error.                                             (gui-astra.test.js)

  # ---------- choosing ----------

  Scenario: A new browser shows Astra, and the title screen switches it
    Given Ilse Varga is at the title screen
    Then the Graphics control shows Astra chosen
    When she chooses Classic graphics
    Then the Graphics control shows Classic chosen
    And she is still at the title screen
    And the browser remembers her choice of look as "classic"
    When she presses L
    Then the Graphics control shows Classic chosen

  Scenario: The Settings in the Esc menu switch it, and the career is as it was
    Given Ilse Varga, a new captain in galaxy 21
    And she has cast off from the capital
    When she presses Escape
    Then the Graphics control shows Astra chosen
    When she chooses Classic graphics
    Then the Graphics control shows Classic chosen
    And the menu is still open, with the view behind it drawn in Classic
    And her career is as it was before she chose
    And her saved game holds no word of the look

  Scenario: L switches the look in flight, and nowhere else
    Given Ilse Varga, a new captain in galaxy 21
    When she presses L
    Then the game is still drawn in Astra
    When she casts off and presses L
    Then the game is drawn in Classic, and a notice says "Graphics · Classic"
    When she presses L
    Then the game is drawn in Astra, and a notice says "Graphics · Astra"
    And only one such notice is showing
    When she holds L down
    Then the look has changed once
    When she opens the gate map and presses L
    Then the look has not changed
    When she closes the map, enters the gate to the first neighbouring system, and presses L in its throat
    Then the look has not changed

  # ---------- only paint ----------

  Scenario: The same flight comes out the same in either look
    When a captain flies 45 frames out from the capital of galaxy 424242 under thrust, once in Classic and once in Astra
    Then both flights leave the same career
    And every ship is in the same place in both
    And the next roll of the dice is the same in both

  Scenario Outline: Everything there is to draw, drawn in <look>
    Given Ilse Varga, a new captain in galaxy 21
    And she has chosen <look> graphics
    And she has cast off from the capital
    When each of the 11 kinds of sun is set before her in turn
    And each of the 9 kinds of planet is set before her, one of them ringed and one settled
    And a rogue planet is set before her
    And each of the 10 kinds of structure is set before her
    And a ship of each of the 18 outlines passes her with its engines lit
    And she travels to the nearest system with an asteroid belt, in her own civilisation's space if she can
    And she lines up on an asteroid and holds the trigger for a second and a half
    And three raiders close in
    And she targets the nearest and holds the trigger for a second and a half
    And she looks at the gate map, crosses to a neighbouring system, and goes back to the title screen
    Then every one of those was drawn in <look>
    And the screen reads cleanly

    Examples:
      | look    |
      | Astra   |
      | Classic |

  # ---------- the rules ----------

  Scenario: The rules of choosing a look, each with a test named for it
    When the unit tests in tests/unit/gui-graphics.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A browser that holds no choice, or holds any word but "classic", or may not be read, shows Astra |
      | The title screen and the Settings of the Esc menu each offer Classic and Astra, and a press takes effect at once, leaves the screen open, and keeps what was typed |
      | L in flight switches the look and says "Graphics · Classic" or "Graphics · Astra", each notice replacing the last, and a held key switches once |
      | L does nothing on the title screen, over the papers, in a panel, at the dock, on the gate map, in a gate, or after the ship is lost |
      | The browser keeps the choice as "classic" or "astra" under lightlag.graphics, and neither the career nor a saved game holds it |
      | The same flight of 45 frames, drawn in either look, leaves the same career, the same positions, and the same next roll of the dice |

  Scenario: The tests that came with the look still pass
    When the unit tests in tests/unit/gui-graphics.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | the title and pause menu share one preference without resetting inputs or the career |
      | a missing, invalid, or inaccessible preference still lets the captain switch |
      | drawing the same flight in either mode leaves the simulation and its random stream alike |

  Scenario: The rules of Astra's painting, each with a test named for it
    When the unit tests in tests/unit/gui-astra.test.js are run
    Then every one of them passes
    And each of these rules has a test named for it
      | A world's surface is painted from its kind and its seed: painted twice it is the same picture, and 2 worlds of one kind with different seeds differ |
      | A surface is painted once, the first time it is drawn, and drawn from the kept picture after that |
      | At most 24 painted surfaces are kept, and the 25th takes the place of the one longest undrawn |
      | Classic paints none of Astra's surfaces |
      | A world's lit side faces the centre of its system in both looks, and a rogue planet has no lit side |
      | Each look draws the 11 kinds of sun, the 9 kinds of planet, a ringed planet, a settled planet, a rogue planet, the 10 kinds of structure, a belt, the 18 ship outlines, a fight, a crossing, the gate map, and the title screen with nothing the canvas would refuse and no error |
