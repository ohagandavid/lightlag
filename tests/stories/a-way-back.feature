Feature: A way back
  A captain in a warship made a couple of deep hyperdrive jumps and could not find her way
  home. Most gates near a capital are small, and a capital ship does not fit them, so in many
  galaxies the hyperdrive is a warship's only way to move. A hyperdrive goes wherever she can
  pick a system on the gate network, and the gate network shows only the systems within 7
  jumps of her, 450 at most. Two jumps out, home was no longer among them, and a system that
  is not drawn cannot be picked. And the gates out there were sparse: a gate link wears with
  the days, so after jumps of several hundred days most links round her had collapsed for
  good. This story changes nothing about the gates. It shows her the way back.

  The view. All of this holds wherever the map is titled "Gate network", at any zoom. The
  view is the part of the map that the side panel leaves clear: on a phone the panel is a
  sheet over the bottom of the window, and on a narrow window a column on the right. Her own
  system stands at the middle of the view, not of the window. A system is on the view when
  its dot lies in it at the zoom she has now, and only a system that is not can have an arrow.

  The systems she has visited. She can pick every system she has visited that is on the view,
  however many jumps away, with a click, a tap, or the D-pad. Such a system is the small dot
  it is today, and its name stands beside it under the pointer and once it is picked. It has
  the side panel of any other system, with the same buttons: "Plot route here", "Add to
  route", and, with a hyperdrive, "Set hyperdrive target".

  The ways back. Two systems are marked as her ways back:
    - home, the capital her career began at, marked "Home";
    - the system her last hyperdrive jump left from, marked "Jumped from".
  The system she is in is never a way back, so a captain at home has none marked, and one who
  has never used a hyperdrive has only "Home". Where home is also the system she jumped from,
  it is marked once, "Home, jumped from". A way back on the view has its mark beside its name,
  and its distance too when it is more than 7 jumps away, as the map is a flat picture of a
  deep space: "Issen · Home · 75 ly away". One off the view has an arrow at the edge of the
  view, pointing to it, as the galactic core's marker does, with what it is, its name, and
  its distance in whole light-years: "Home · Sarsarmi · 79 ly away".

  Other arrows. With a hyperdrive, her hyperdrive target has an arrow when it is off the
  view: "Hyperdrive target · Talgolgol · 47 ly away". So has the system picked, such as one
  picked from its entry in the Encyclopedia Galactica: "Picked · Akux · 52 ly away". A system
  that is several of home, jumped from, and hyperdrive target has 1 arrow that says each, in
  that order ("Home, hyperdrive target · Sarsarmi · 79 ly away"). "Picked" is said only of a
  system that is none of the three: the arrow of the system picked is ringed, as a picked
  system is. So there are never more than 4 arrows beside the core's. No arrow or label lies
  over another, over the marked name of a way back on the view, over her own system's name,
  over the map's scale, over the core's marker, or over the map's heading: one that would is
  moved along the edge until it is clear, home first. In a small view, less than 360 px wide
  or 250 px high, the names and the scale give way: an arrow keeps clear of them only where
  a place exists, and always of the other arrows, the core's marker, and the heading. A label
  too wide for the view is written on 2 lines, what it is and then its name and distance.

  Picking an arrow. A click or a tap on an arrow or its label picks the arrow's system,
  whatever lies under it, as the label hides it; turning or zooming the map uncovers that
  system. "Set hyperdrive target" is then one press away. With a gamepad the D-pad moves
  among the systems on the view, and when none lies further the way she presses, it picks the
  nearest arrow lying further that way.
  The arrows are on the gate network alone: the whole galaxy is so wide that everywhere she
  has been lies under her own mark.

  Where the last jump left from. Her log already records each hyperdrive crossing with the
  system it left and the system it reached, so the save gains no field and its version does
  not change. The log keeps its last 80 entries. Once the last hyperdrive crossing has dropped
  out of it, only "Home" is marked.

  The galley. A gate warns her when the crossing is longer than the galley will last. The
  hyperdrive said nothing, and a jump of 473 days starved a warship's crew, who took the ship
  the moment she arrived. Now, in a ship with a hyperdrive, setting a target says so, in the
  gate's words, after the message that names the target: "Warning: the jump takes 473 days
  and the galley holds 200 of the 946 rations the crew will eat." It counts as a gate crossing
  counts: sleepers in cryobeds eat nothing. With food enough there is no warning, and a ship
  with no hyperdrive is never warned. The warning stops nothing: she may jump hungry. It
  comes where the target's own message comes today: a toast over the dock, and in flight a
  line on the ship's display, which she reads when she closes the map.

  The box. In the Encyclopedia Galactica's box, the first click on a name it had found was
  lost: the names were drawn afresh as the box lost the pointer, between the press and the
  release. Now leaving the box does not redraw them, and 1 click opens the entry. This is the
  road to a system that is neither on the view nor a way back: find it in the box, and "Show
  on gate map" picks it.

  Where the rules live. Which systems are ways back, and the galley's warning, belong to the
  flight of the ship, in js/flight. The map only draws them and lets her pick them.

  What stays. A hyperdrive still takes 10 days a light-year. The gate network still shows the
  systems within 7 jumps, 450 at most. Gate links wear and collapse for good as before, by
  David's choice (2026-12-29).

  Choices made here that David did not make:
    - the marks' words: "Home", "Jumped from", "Hyperdrive target", and "Picked";
    - distances on the arrows in whole light-years, as the core's marker gives its own;
    - one arrow for a system that is several things, and no arrows on the whole galaxy;
    - only the last hyperdrive jump is marked, not each jump before it, and not a gate
      crossing;
    - the map centres her own system in the part the side panel leaves clear, which moves
      the map on a phone and on a narrow window;
    - the warning comes when the target is set, where she can still buy food, and not again
      when she presses J; it says "the jump" where a gate says "the crossing"; in flight she
      reads it on closing the map, and a toast on the map there would be more work;
    - a click on an arrow's label picks the arrow's system even over a system's dot, as the
      opaque label hides that dot; the system it covers is uncovered by turning or zooming the
      map, and the D-pad still reaches it;
    - a visited system far off the view is reached through an arrow, the box, or the wheel:
      rolling it out 2 or 3 notches also brings home onto the view.

  The 12 rules this story adds or changes. Each is the title of a unit test. A file of unit
  tests of the rules loads 1 part of the game and no page (one-part-at-a-time), so the tests
  are in 2 files:
    - tests/unit/way-back.test.js, with part('flight'): rules 1, 2, and 11;
    - tests/unit/gui-way-back.test.js, with the whole page, as they are about the GUI: rules
      3 to 10 and 12. Rules 8 and 10 are tried with the map turned and at full zoom, and
      rule 12 by sending the box its "change" between the press and the release.
    1. The ways back are at most 2 systems: home, the capital her career began at, and the
       system her last hyperdrive jump left from; the system she is in is never 1 of them,
       and a system that is both counts once.
    2. The system her last hyperdrive jump left from is read from the newest hyperdrive
       crossing among the 80 entries of her log; with none there home is the only way back,
       and the save gains 0 fields.
    3. On the gate network, at any zoom, a system is on the view when its dot lies in the
       part of the map the side panel leaves clear, her own system stands at the middle of
       that part, and only a system off the view has an arrow, at the view's edge.
    4. A click or the D-pad picks every system she has visited that is on the view, however
       many jumps away, as well as the systems within 7 jumps.
    5. A visited system picked beyond 7 jumps has the side panel of any other, and with a
       hyperdrive 1 of its buttons is "Set hyperdrive target".
    6. A way back on the view is marked "Home" or "Jumped from" beside its name, with its
       distance when it is more than 7 jumps away, and one off the view has 1 arrow with its
       mark, its name, and its distance in whole light-years.
    7. With a hyperdrive her target has an arrow when it is off the view, and so has the
       system picked; a system that is several of home, jumped from, and hyperdrive target
       has 1 arrow that says each, and one that is only picked says "Picked".
    8. No arrow or its label overlaps another arrow, the marked name of a way back on the
       view, her own system's name, the map's scale, the galactic core's marker, or the map's
       heading (the names and the scale give way in a small view, less than 360 px wide or
       250 px high): one that would is moved along the edge until it is clear, in the order
       home, jumped from, hyperdrive target, picked.
    9. A click on an arrow or its label picks the arrow's system, whatever lies under it, and
       elsewhere a click picks as today.
    10. The D-pad moves among the systems on the view, and with 0 of them further the way
        pressed it picks the nearest arrow lying further that way, at any angle.
    11. With a hyperdrive, setting a target warns, in a gate's words, when the food in the
        hold is less than the rations of the jump's days, with sleepers in cryobeds eating
        0; with food enough, or with no hyperdrive, there is no warning.
    12. Leaving the encyclopedia's box does not redraw the names it has found, so 1 click on
        a found name opens its entry.

  Stories that change with this one, and how:
    - one-part-at-a-time: its table gains way-back.test.js on flight; gui-way-back.test.js
      loads the page, and is held to its name.
    - the-encyclopedia-galactica: "The box" says that 1 click on a found name opens it. Its
      rules stand.
    - gamepad: the map's line says the D-pad reaches the visited systems and the arrows.
    - hyperdrive-target-button, capital-ships, hyperlight, and close-in-on-the-gate-network:
      no word changes.
    - 2 unit tests gain the warning as a second message, or food enough for the jump in
      their set-up: "A hyperdrive target can be any system but the one the ship is in ..."
      (rules-hyperdrive.test.js) and "Setting a hyperdrive target on the map over the dock
      tells her in a toast ..." (gui-dock-map.test.js).
    - screens: map and map-small, taken 1 jump from home, gain "Home" beside the capital's
      name. map-small and dock-map-narrow move, as her own system is centred in the part
      the side panel leaves clear. Two pictures are new: way-back and way-back-small.
    - docs/make-design-doc.js: the gate network's text tells of the ways back and their
      arrows, and the hyperdrive's of the galley's warning.

  Background:
    # In galaxy 21 a career begins at Port Belith in Sarsarmi. Talgolgol lies 47 light-years
    # from Sarsarmi, 7 jumps and 473 days by hyperdrive, at the very edge of the gate network.
    # Vorak lies 33 light-years beyond Talgolgol, 332 days more and 7 jumps, and 79
    # light-years and 13 jumps from Sarsarmi: home is not among the systems its gate network
    # shows. The warship of the "warship" code is an Ironside Cruiser with 200 crates of
    # food, and her crew eat 2 a day. She fits none of Sarsarmi's 4 gates.
    Given Marit Solberg, a new captain in galaxy 21
    And she has cast off from the capital
    And she enters the cheat code "warship"

  Scenario: Two jumps out, an arrow points home
    Given she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she opens the map
    Then an arrow at the edge of the map reads "Home · Sarsarmi · 79 ly away"
    And Talgolgol is marked "Jumped from" beside its name
    And no arrow points to Vorak, the system she is in

  Scenario: Picking the arrow sets the way home
    Given she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she opens the map
    And she clicks the arrow home
    Then Sarsarmi is the one picked
    And the arrow home is ringed
    And a "Set hyperdrive target" button sits next to "Plot route here"
    When she clicks "Set hyperdrive target"
    Then that system is her hyperdrive target
    And the arrow reads "Home, hyperdrive target · Sarsarmi · 79 ly away"

  Scenario: A visited system beyond seven jumps can be picked where it lies
    # Sarsarmi is 13 jumps from Vorak and off the view. Two notches of the wheel bring its
    # dot onto the view, and its arrow goes.
    Given she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she opens the map
    And she rolls the wheel out 2 notches
    Then the map is still titled "Gate network"
    And the map has no arrow home
    When she clicks the dot of Sarsarmi
    Then Sarsarmi is the one picked
    And its dot reads "Sarsarmi · Home · 79 ly away"
    And a "Set hyperdrive target" button sits next to "Plot route here"

  Scenario: At home there is no way back to show
    When she opens the map
    Then the map has no arrow but the galactic core's
    And nothing on the map is marked "Home" or "Jumped from"

  Scenario: Home and the system she jumped from are one arrow
    # One jump of 79 light-years, straight from Sarsarmi to Vorak.
    Given she has jumped by hyperdrive to Vorak, with the galley kept full and the crew paid
    When she opens the map
    Then an arrow at the edge of the map reads "Home, jumped from · Sarsarmi · 79 ly away"
    And the map has 1 arrow beside the galactic core's

  Scenario: A captain who has never used a hyperdrive has only Home
    Given she flies a Wren Skiff, which fits every gate
    And she has travelled gate by gate to Saris, 1 jump from the capital
    When she opens the map
    Then Sarsarmi is marked "Home" beside its name
    And nothing on the map is marked "Jumped from"

  Scenario: The arrows with a gamepad
    Given she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    And she has a gamepad connected
    When she presses View on the gamepad
    And she presses the D-pad towards the arrow home until the pick no longer moves
    Then Sarsarmi is the one picked

  Scenario: A system picked from its entry is pointed to as well
    Given she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she presses I and types "Sars" in the box
    And she clicks Sarsarmi in the list, once
    Then the entry for Sarsarmi is open
    When she presses "Show on gate map"
    Then the gate map is open
    And Sarsarmi is the one picked
    And the arrow reads "Home · Sarsarmi · 79 ly away"

  Scenario: The hyperdrive warns of a jump the galley will not last
    When she presses M and picks Talgolgol
    And she clicks "Set hyperdrive target"
    And she closes the map
    Then the ship's display says "Warning: the jump takes 473 days and the galley holds 200 of the 946 rations the crew will eat."

  Scenario: With food enough, the hyperdrive has no warning
    Given she has 1,000 crates of food staples
    When she presses M and picks Talgolgol
    And she clicks "Set hyperdrive target"
    And she closes the map
    Then the game gives no warning about the galley
