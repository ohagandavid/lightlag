Feature: Mind your distance
  Ten peoples keep a custom round their ships, and until now a captain learned each one in a
  cantina or the hard way. Now a Tactician marks them on the Tactical HUD, in space, round the
  ship itself:
    - a no-go zone, a solid amber ring: 380 m round the Thalm and the Kiriit, who must be
      hailed first, and 320 m round the Enneth and the Quiet;
    - a slow zone, a dashed yellow ring: 450 m round the Vashti and the Pirrik, under 170;
    - a hold-fire zone, a dotted white ring: 800 m round the Kesh and the Ossrek;
    - no ring round the Oru and the Nereth, only the words "Do not scan" at the ship.
  Red, blue, green, and lilac already mean enemy, ally, wildlife, and gates on this HUD, so a
  zone is amber, yellow, or white, and its line and its words say the same as its colour.

  A calm mark's words stand on its ring where the captain would cross it: "No-go 320 m",
  "Slow: under 170", "Hold fire 800 m", and "No-go 380 m · hail first [H]". Where H would greet
  some other ship, the words say how to reach this one: "hail first [Tab], then [H]".

  A mark that needs her now turns red with a heavy line, and its words move to the Tactician's
  line, just under her own ship, where no zoom and no small screen can hide them: "Turn away:
  Quiet no-go", "Slow down: Vashti, under 170", "Hail or leave: Thalm, 7 s [H]". Inside a zone
  that is not red the line still reads: "Vashti slow zone: 165 / 170", "Hold fire: Kesh". The
  warning comes 3 seconds before the line, or sooner for a ship too heavy to stop in 3.

  The first time the Tactician marks a people's zone she says the custom in the message feed,
  and the encyclopedia keeps it. The autopilot slows for the Vashti, and now in time even in
  a fast ship, so a slow zone does not warn while it has the helm; it does not steer round a
  no-go zone, and How to play says so. This story adds no rule of offence and changes none: a
  mark shows what the ship would do now, by the rule that decides it. No price or wage changes.

  The rules this story adds. Each has a unit test titled with the rule, in
  tests/unit/mind-your-distance.test.js, or in tests/unit/gui-mind-your-distance.test.js where
  the rule is about where things stand on the screen:
    1. A ship is marked only with a Tactical HUD fitted and on, a Tactician aboard, the ship
       within radar range (2,600 m with stock sensors), its people keeping a custom, and the
       ship not hostile to the captain; a dark ship is marked like any other.
    2. A Hail-first ship is marked with a no-go zone of 380 m, and a Perimeter ship with one of
       320 m.
    3. A Speed-shy ship is marked with a slow zone of 450 m, under 170.
    4. A Duellist ship is marked with a hold-fire zone of 800 m.
    5. A Sweep-shy ship is marked with the words "Do not scan" and no ring, and when targeted
       reads "Do not scan" on a third line of its row in the target readout.
    6. A ring's line is measured on the screen, the same at every zoom: solid 2.5 px, dashes of
       14 px with gaps of 8, or dots of 3.5 px, 9 px apart, over a dark underlay, and 5 px
       when red.
    7. A calm mark's words stand on its ring at the point nearest the captain's ship, and are
       left out where that point is off the screen or under one of the HUD's boxes.
    8. Only the 3 rings whose edges are nearest the captain's ship carry words, and of two
       whose words would overlap only the nearer; "Do not scan" is always shown.
    9. A Hail-first mark names the hail key, as the gamepad or the keyboard has it, and before
       it the target key when a hail would not reach that ship now and it is not her target.
    10. A hail lifts a Hail-first ship's zone at once.
    11. The warning time is 3 seconds, or the time the captain's ship needs to turn about and
        stop from its present speed when that is longer.
    12. A no-go zone is red while the captain is inside it, and when the two ships, on their
        present courses and speeds, would bring her inside it within the warning time.
    13. A slow zone is red while the captain is inside it flying over 170, and, unless the
        autopilot has the helm, when she is flying over 170 and the two ships' courses would
        bring her inside it within the warning time.
    14. A hold-fire mark and a do-not-scan mark never turn red.
    15. A mark that is red, is asking, or has the captain inside its zone carries no words on
        its ring and reads on the Tactician's line, 40 px under her own ship, with its
        people's name.
    16. The Tactician's line shows one mark, a ship that is asking before one that is red and
        a red one before the rest, and counts the others as "+2 more".
    17. A ship that is asking shows the whole seconds she has left, "Hail or leave: Thalm, 7 s
        [H]" whatever ship is nearer, since 1 hail answers every ship that waits, or "Leave:
        Quiet, 7 s" where a hail settles nothing, and its ring is red.
    18. A ship that lets closeness pass keeps its ring 1 px thin with the words "lets you
        pass", and never turns red.
    19. A pass with 10 seconds or less to run counts them, "No-go 320 m in 5 s", and with 3
        seconds or less to run the ship is marked as if the pass were over.
    20. A ship that turns hostile loses its mark, and one talked down by a hail gets it back,
        unless it is Hail-first: that hail has settled it.
    21. The first time a people's zone is marked, the Tactician says the custom once if the
        captain does not know it yet, and the encyclopedia keeps it.
    22. The cheat code "spawn calm SPECIES" puts a calm trader of that people 650 m away, in no
        hurry, is named in the list of known codes, and with a name no people has is an unknown code.
    23. A ring stands where its rule bites: a slip that gives offence 1 m inside it gives none
        1 m outside it, and the seconds a ship holds off after a warning or a hail do not lift
        its mark.
    24. The autopilot, the computer's or a hired pilot's, has slowed her to 170 before she comes
        within 450 m of a peaceful Speed-shy ship, even one flying at her.

  Background:
    Given Odile Marsh, a new captain in galaxy 21
    And she has cast off with no translator, crew or facilities
    And she enters the cheat codes "hud tactical" and "crew tactician"

  Scenario Outline: The Tactician marks a <species> ship's zone
    Given a <species> trader is 900 metres away
    Then the <species> ship is ringed by a <ring> ring, <radius> metres out
    And the ring's words read "<words>"
    And the words stand on the ring at the point nearest her ship
    When the <species> ship moves off
    Then the ring moves with it

    Examples:
      | species | ring          | radius | words                        |
      | Thalm   | solid amber   | 380    | No-go 380 m · hail first [H] |
      | Quiet   | solid amber   | 320    | No-go 320 m                  |
      | Vashti  | dashed yellow | 450    | Slow: under 170              |
      | Kesh    | dotted white  | 800    | Hold fire 800 m              |

  Scenario: The Oru are marked with words alone
    Given an Oru trader is 900 metres away
    Then the Oru ship has no ring
    And the words at the Oru ship read "Do not scan"
    When she targets it
    Then the third line of its row in the target readout reads "Do not scan"

  Scenario: No Tactician, no HUD, or no custom, and there is no mark
    Given a human trader is within 2,000 m
    And a Quiet trader is 900 metres away
    Then the Quiet ship is marked
    And the human trader is not marked
    When she presses T
    Then no ship is marked
    When she presses T
    And she puts her Tactician ashore
    Then no ship is marked

  Scenario: A ship beyond radar range is not marked
    Given a Quiet trader is 3000 metres away
    Then the Quiet ship is not marked
    When she enters the cheat code "sensors 1"
    Then the Quiet ship is marked

  Scenario: A dark ship is marked too
    Given a Vashti trader smuggling Dreamspore, her transponder off, is 900 metres away
    Then the Vashti ship is ringed by a dashed yellow ring, 450 metres out

  Scenario: The words say how to reach the ship that must be hailed
    Given a Thalm trader is 900 metres away
    And a human trader is nearer her than it
    Then the ring's words read "No-go 380 m · hail first [Tab], then [H]"
    When she targets the Thalm ship
    Then the ring's words read "No-go 380 m · hail first [H]"
    When she closes on it at 250 metres a second
    Then the Tactician's line reads "Hail first: Thalm [H]"
    When she hails
    Then the Thalm ship has been greeted
    And the Thalm ship is not marked

  Scenario: With a gamepad the words name its hail button
    Given a Thalm trader is 900 metres away
    When she presses Y on the gamepad
    Then the ring's words read "No-go 380 m · hail first [B]"
    When she presses B on the gamepad
    Then the Thalm ship has been greeted
    And the Thalm ship is not marked

  Scenario: A no-go zone turns red in time to turn away
    Given a Quiet trader is 900 metres away
    When she closes on it at 100 metres a second
    Then the Quiet ship's ring is amber, with a line 2.5 pixels wide
    When she closes on it at 250 metres a second
    Then the Quiet ship's ring is red, with a line 5 pixels wide
    And the ring carries no words
    And the Tactician's line reads "Turn away: Quiet no-go"
    When she turns away
    Then the Quiet ship's ring is amber
    And the ring's words read "No-go 320 m"
    When she stops and the Quiet ship closes on her at 250 metres a second
    Then the Quiet ship's ring is red
    When she drifts inside its zone and it lets her off with a warning
    Then the Quiet ship's ring is red
    And the Tactician's line reads "Leave: Quiet no-go"

  Scenario: A slow zone turns red only for a ship flying too fast
    Given a Vashti trader is 900 metres away
    When she closes on it at 160 metres a second
    Then the Vashti ship's ring is yellow
    When she closes on it at 250 metres a second
    Then the Vashti ship's ring is red
    And the Tactician's line reads "Slow down: Vashti, under 170"
    When she drifts inside its zone at 165 metres a second
    Then the Vashti ship's ring is yellow
    And the Tactician's line reads "Vashti slow zone: 165 / 170"
    When she backs off, sets course past the Vashti ship, and engages the autopilot
    Then the Vashti ship's ring is never red on the way past

  Scenario: A hold-fire zone never turns red, and reads on a phone from deep inside
    Given a 844 by 390 pixel window
    And a Kesh trader is 900 metres away
    When she closes on it at 250 metres a second
    Then the Kesh ship's ring is white
    When she stops 300 metres from it and zooms right in
    Then no part of the Kesh ship's ring is on the screen
    And the Tactician's line reads "Hold fire: Kesh"

  Scenario Outline: An enemy has no manners left to mind: a <species> ship
    Given a <species> trader is 900 metres away
    When the <species> ship turns hostile to her
    Then the <species> ship is not marked
    When she keeps hailing it
    Then it eventually stands down
    And the <species> ship is <after>

    Examples:
      | species | after      |
      | Quiet   | marked     |
      | Thalm   | not marked |

  Scenario: The Tactician says a custom the first time she marks it
    Given a Vashti trader is 900 metres away
    Then the message feed reads "Tactician: Vashti read speed as a shout. Keep under 170 near their ships."
    And her encyclopedia now explains Vashti etiquette
    When a second Vashti trader comes within radar range
    Then the Tactician does not say it again
    Given she has learnt Kesh etiquette in a cantina
    When a Kesh trader comes within radar range
    Then the Tactician says nothing of the Kesh

  Scenario: Only the three nearest rings carry words
    Given four Quiet traders are 500, 600, 700, and 1,200 metres away
    And a Kesh trader is 850 metres away
    Then the Quiet ships 500 and 600 metres away carry the words "No-go 320 m"
    And the Kesh ship, whose ring is 50 metres from her, carries the words "Hold fire 800 m"
    And the other two Quiet ships keep their rings, with no words
    When an Oru trader comes within radar range, farther off than all five
    Then the words at the Oru ship read "Do not scan"

  Scenario: The outfitter, the cantina, and the encyclopedia say what a Tactician marks
    Then the Tactical HUD's description ends "A Tactician reads enemy power and weapons, and marks the zones other peoples keep round their ships."
    And the Tactician's description reads "Reads enemy power and weapons on a Tactical HUD, and marks the zones other peoples keep round their ships"
    And the outfitter, the cantina, and the encyclopedia show those words
    And a custom she has not learnt reads "Unknown. Ask around in cantinas, fly with a Tactician, or learn the hard way."
    And How to play says a Tactician marks the zones, and names her marks as a way to learn the customs
    And How to play says the autopilot slows for a slow zone and does not steer round a no-go zone
    And the Tactical HUD still costs 7,500 credits, and a Tactician 850 to hire and 17 a day

  Scenario: Spawning a calm ship to try a mark
    When she enters the cheat code "spawn calm thalm"
    Then a Thalm trader appears 650 metres away
    And it is not hostile to her
    And the Thalm ship is ringed by a solid amber ring, 380 metres out
    And the list of known codes names "spawn calm SPECIES"
    When she enters the cheat code "spawn calm raider"
    Then it is an unknown code

  # Which ship asks and which lets her pass is room-at-the-gate.feature's to say; these two show how the Tactician shows it.

  Scenario Outline: A <species> ship that is asking shows the seconds she has left
    Given a <species> trader that would ask her first is 900 metres away
    And three Vashti traders are nearer her than it
    When she comes inside its zone and it asks her to mind her distance
    Then the Tactician's line reads "<at first>"
    And the line counts "+3 more"
    And the <species> ship's ring is red
    When 3 seconds pass
    Then the Tactician's line reads "<later>"

    Examples:
      | species | at first                       | later                         |
      | Thalm   | Hail or leave: Thalm, 10 s [H] | Hail or leave: Thalm, 7 s [H] |
      | Quiet   | Leave: Quiet, 10 s             | Leave: Quiet, 7 s             |

  Scenario: A ship that lets it pass says so, and says when that ends
    Given a Quiet trader that would let her closeness pass is 900 metres away
    Then the Quiet ship is ringed by a thin amber ring, 320 metres out
    And the ring's words read "No-go 320 m · lets you pass"
    When she closes on it at 250 metres a second
    Then the Quiet ship's ring is amber
    When its pass has 5 seconds left to run
    Then the ring's words read "No-go 320 m in 5 s"
    When she is inside its zone and its pass has 3 seconds left to run
    Then the Quiet ship's ring is red
    And the Tactician's line reads "Leave: Quiet no-go"
