Feature: Tactical and mining HUDs
  Outfitters sell two heads-up displays. They sit on the console, so they take no facility bay.
  The Tactical HUD (7,500 cr) turns the target readout into a list: the targeted ship first,
  then the three nearest enemies, then every allied ship running its transponder, each with its
  hull and shields, coloured red for enemies, blue for allies, and green for wildlife. It sees as
  far as the radar, so better sensors find enemies farther out. A Tactician on the crew (a new
  role, 850 cr to hire, 17 cr a day) adds each enemy's power and weapons status.

  Ships run their transponders in normal flight. Warships switch theirs off to fight, raiders
  never light theirs, and smugglers (one trader in six, carrying Dreamspore) fly dark to escape
  detection, so a dark ship counts as a threat. The captain can switch the transponder off too:
  hostile ships then notice the ship at half their usual range, but a lawful patrol within
  1,500 m challenges a dark ship, and after 10 seconds still dark treats it as hostile. A ship that
  Halvorsen Mutual replaces, after a battle or a mutiny, leaves port with its transponder on.

  The Mining HUD (5,000 cr) tags isotope-rich and crystal asteroids and unlooted derelicts. One
  asteroid in 25, other than plain ore, hides a xeno-artifact, which it always yields when broken;
  with superior sensors (Sensors Mk 3 or better) the Mining HUD tags those asteroids in gold.

  Keys: T tactical HUD, O mining HUD, P transponder. On a gamepad, hold View and press the D-pad:
  up tactical HUD, right mining HUD, down transponder. A tap of View alone still opens the map.
  The key strip names them once they are fitted. Cheat codes stage it all: "hud tactical",
  "hud mining", "crew tactician", "sensors N", "spawn smuggler", "spawn patrol", and
  "spawn wildlife".

  Background:
    Given Imogen Vale, a new captain in galaxy 21
    And she has 100,000 credits

  Scenario: Buying the HUDs at the outfitter
    Given she docks at the capital's outfitter
    When she buys a Tactical HUD and a Mining HUD
    Then she has paid 12,500 credits
    And both HUDs are fitted without using a facility bay
    And the ship screen lists the Tactical HUD and the Mining HUD

  Scenario: The target readout without a Tactical HUD shows only the target
    Given she has cast off from the capital
    And two raiders and a human patrol are within 2,000 m
    When she targets the human patrol
    Then the target readout shows only the human patrol

  Scenario: The Tactical HUD lists the target, three enemies, and the allies, by colour
    Given she enters the cheat code "hud tactical"
    And she has cast off from the capital
    And four raiders, two human patrols, a human trader, and a void-ray are within 2,000 m
    When she targets the void-ray
    Then the target readout lists the void-ray first, in green
    And then the three nearest raiders, in red
    And then the two human patrols and the human trader, in blue
    And each line shows the ship's hull and shields
    And the fourth raider is not listed
    When she presses T
    Then the target readout shows only the void-ray
    And the game says the Tactical HUD is off

  Scenario: A Tactician reads the enemy's power and weapons
    Given she enters the cheat code "hud tactical"
    And she has cast off from the capital
    And a raider is within 2,000 m with its guns hot
    Then the raider's line shows no power or weapons status
    When she enters the cheat code "crew tactician"
    Then the raider's line shows its power and its weapon, hot
    And her crew includes a Tactician drawing 17 credits a day

  Scenario: Better sensors see enemies farther out
    Given she enters the cheat code "hud tactical"
    And she has cast off from the capital
    And a raider sits 3,000 m away
    Then the target readout does not list the raider
    When she enters the cheat code "sensors 1"
    Then the target readout lists the raider, in red

  Scenario: A warship goes dark to fight, and lights up again after
    Given she enters the cheat code "hud tactical"
    And she has cast off from the capital
    And a human patrol is within 2,000 m with its transponder on
    Then the patrol is listed as an ally
    When a raider attacks the patrol
    Then the patrol switches its transponder off
    And the target readout lists the patrol as a threat, transponder off
    When the raider is destroyed and 20 seconds pass
    Then the patrol switches its transponder on again
    And the patrol is listed as an ally

  Scenario: A smuggler flies dark and reads as a threat
    Given she enters the cheat code "hud tactical"
    And she has cast off from the capital
    When she enters the cheat code "spawn smuggler"
    Then a trader carrying Dreamspore is within 2,000 m with its transponder off
    And the target readout lists the smuggler as a threat, transponder off

  Scenario: Flying dark slips past raiders but draws the patrols
    Given she has cast off from the capital
    When she presses P
    Then her transponder is off and the HUD says so
    And a raider 1,500 m away does not notice her
    When a human patrol comes within 1,500 m
    Then the patrol challenges her to light her transponder
    And after 10 seconds still dark the patrol treats her as hostile
    When she presses P
    Then her transponder is on
    And the patrol stands down

  Scenario: The Mining HUD tags rich asteroids and derelicts
    Given she enters the cheat code "hud mining"
    And she has cast off from the capital
    When she enters the cheat code "spawn asteroids"
    Then every isotope-rich and crystal asteroid in radar range is tagged
    And no plain ore or ice asteroid is tagged
    And every unlooted derelict in the system is tagged with its distance
    When she presses O
    Then nothing is tagged
    And the game says the Mining HUD is off

  Scenario: Superior sensors find the asteroids with artifacts
    Given she enters the cheat code "hud mining"
    And she has cast off from the capital
    And a crystal asteroid hiding a xeno-artifact drifts 500 m away
    Then the asteroid is tagged as crystal, not as an artifact
    When she enters the cheat code "sensors 3"
    Then the asteroid is tagged as an artifact, in gold
    When she breaks the asteroid
    Then a xeno-artifact drifts among the pieces

  Scenario: The HUDs and the transponder from a gamepad
    Given she enters the cheat codes "hud tactical" and "hud mining"
    And she has cast off from the capital
    When she holds View and presses up on the D-pad
    Then the Tactical HUD is off
    When she holds View and presses right on the D-pad
    Then the Mining HUD is off
    When she holds View and presses down on the D-pad
    Then her transponder is off
    And the map did not open
    And the key strip names View with the D-pad for the HUDs and the transponder

  Scenario: A ship lost in battle is replaced with its transponder on
    Given she has cast off from the capital
    And she presses P
    When her ship is destroyed
    And she accepts the payout
    Then her transponder is on

  Scenario: A ship taken by mutineers is replaced with its transponder on
    Given she has 2 deckhands, no food in the hold, and a crew morale of 10
    And she has cast off from the capital
    And she presses P
    When 3 days pass
    And the insurer's offer comes up
    And she accepts
    Then her transponder is on
