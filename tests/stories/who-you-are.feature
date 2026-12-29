Feature: Who you are
  A career used to open straight onto the docked screen, and a new captain had to piece together
  who she was from the message feed, the encyclopedia, and the ship console. Now the first
  thing a new career shows is one window, the captain's papers, which says who she is and what
  she flies.
  When she closes it, the docked screen of the port she starts at is there, on its Overview.

  The papers are headed "Captain's papers", open with the first day's own line ("Day 0. <system>,
  heart of the <civilisation>. Your Wren Skiff is paid off. Mostly."), and have two parts.
    Who you are:
      - her people, by its proper name and its common one, and that people's own line from the
        encyclopedia ("Human (humanoids)", "Loud, curious, and everywhere the gates allowed;
        ...");
      - its body, its mass, and its size, each as the encyclopedia gives it ("Featherless biped,
        warm-blooded", 70 kg, and a height of 1.7 m; a Thalm's size is a length of 2.6 m);
      - its 2 traits, each with what it means ("Adaptable", "Twice-risen");
      - the civilisation she belongs to, and her standing with it in the game's usual words,
        "Neutral (10)";
      - the port she starts at, what kind of place it is, and its system.
    Your ship:
      - the hull and its builder, with the hull's own line ("Wren Skiff", "Halvorsen Yards",
        "The ship everyone learns on and nobody admits to missing."), and "Paid off. Mostly.";
      - 60 armour and 40 shield;
      - a hold of 20;
      - 1 weapon mount, fitted with a Pulse Laser;
      - 3 berths, with 1 deckhand aboard at 5 cr a day.
  That is all: the papers are about her and her ship. What is in the hold, what is in her purse,
  and the galaxy's line with its seed stay where they are today, in the docked screen, the ship
  console, and the first day's messages. The window addresses her as "you", as the game always
  has. It gives her no name: the game has never named its captain, and this story does not start
  naming her.

  The papers come up on every new career: New game, Advanced world generation, and New game from
  the pause menu. They never come up on Continue, on an imported career, or on any later docking,
  and nothing in the game opens them again. Everything in them can still be found where it was,
  in the encyclopedia and the ship console.

  The window has one button, "Continue to dock [Enter]", worded for every people and every kind
  of port: a Thalm at a flooded cylinder does not step ashore. Enter, Space, and Esc close the
  papers too, and so do A and B on a gamepad. A key or a button that is still held from starting
  the career does not close them: it must be let go and pressed again, so the papers are never
  dismissed by the press that made them. While they are open the docked screen's keys do
  nothing: Esc closes the papers and does not cast off, and 2 does not open the Market. They fit
  a phone held upright, 420 pixels wide, scrolling if they must, with the button always in reach.

  She is already berthed, and the career already saved, while she reads. Should a galaxy ever
  give her a start with no berth, the papers still come up, and still name the port she starts
  at, and closing them shows whatever screen lies beneath.

  Nothing else about the start changes: the same port, the same Wren Skiff, day 0, 3,000 cr, the
  same messages in the feed, the same entries in the captain's log, and the same news.

  What this does to the other stories. Every step that starts a career in the page now meets the
  papers, and each one that used to end at the docked screen reads them and closes them, so the
  stories that use it carry on unchanged:
    - "a new captain in galaxy N" closes them with Enter;
    - "names the seed "..." and generates the galaxy" closes them with Enter;
    - "starts a new game, casts off, and docks again" closes them with Enter before casting off;
    - "presses A on the gamepad until a career has begun" presses A once more, on the papers.
  Only this story's own steps stop at the papers: "starts a new game in galaxy N", and "names the
  seed "...", generates the galaxy, and stops at her papers", which is worded apart from the
  older step on purpose.

  The seven rules this story adds. Each has a unit test titled with the rule. Rules 1 to 4 are
  played with js/flight alone and rule 5 with js/port alone, with no page. Rules 6 and 7 are
  about the window itself, and are tested in tests/unit/gui-who-you-are.test.js. The words and
  figures are the game's: js/flight works the papers out, and the GUI only draws them.
    1. A new captain's papers name her people by its proper name and its common name, with its
       body, its mass, its size as the encyclopedia gives it, and its 2 traits.
    2. A new captain's papers name the civilisation she belongs to, her standing with it, which
       is Neutral (10), and the port and the system she starts at.
    3. A new captain's papers give her ship as a Wren Skiff by Halvorsen Yards, paid off, mostly,
       with 60 armour, 40 shield, a hold of 20, 1 weapon mount fitted with a Pulse Laser,
       3 berths, and 1 deckhand at 5 cr a day.
    4. Working out the papers changes nothing in the career.
    5. A new career posts its papers exactly once, after the ship has tried to dock, and a loaded
       career posts none.
    6. The papers close on their button, Enter, Space, Esc, or a gamepad's A or B, and leave the
       docked screen on its Overview with the ship still berthed.
    7. While the papers are open the docked screen's keys do nothing, and a key or a button held
       since before they opened does not close them.

  # ---------- a new career ----------

  Scenario: A new game opens on the captain's papers
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    Then the captain's papers are open
    And they open with the first day's line, "Day 0", her system, her civilisation, and "Your Wren Skiff is paid off. Mostly."
    And they say she is Human, one of the humanoids, a featherless biped of 70 kg and a height of 1.7 m
    And they give her people's two traits, Adaptable and Twice-risen, and what each means
    And they name the civilisation she belongs to, and her standing with it, Neutral (10)
    And they name the port she starts at, what kind of place it is, and its system

  Scenario: The papers say what she flies
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    Then the captain's papers say her ship is a Wren Skiff, built by Halvorsen Yards, and paid off, mostly
    And they give it 60 armour, 40 shield, and a hold of 20
    And they give it 1 weapon mount, fitted with a Pulse Laser
    And they give it 3 berths, with 1 deckhand aboard at 5 credits a day

  Scenario: The papers keep to her and her ship
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    Then the captain's papers do not give her credits, her cargo, or the galaxy's seed

  Scenario: Going to the dock shows the docked screen
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    And she presses the papers' button, "Continue to dock [Enter]"
    Then the papers are gone
    And she is docked at the capital, on the Overview
    And the port and the civilisation in the docked screen's header are the ones her papers named
    And it is day 0, and she has 3,000 credits
    And the captain's log opens with the Day 0 line and the galaxy's line with seed 21, as it always has

  Scenario Outline: <key> closes the papers
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    And she presses <key>
    Then the papers are gone
    And she is docked at the capital, on the Overview

    Examples:
      | key                |
      | Enter              |
      | Space              |
      | Esc                |
      | A on the gamepad   |
      | B on the gamepad   |

  Scenario: The key that starts the career does not close the papers
    Given Juno Adeyemi is at the title screen
    When she holds Enter down on the New game button, and keeps it held for a second
    Then the captain's papers are open
    When she lets Enter go and presses it again
    Then the papers are gone
    And she is docked at the capital, on the Overview

  Scenario: A held A on the gamepad does not close the papers
    Given Juno Adeyemi is at the title screen
    And she has a gamepad connected
    When she holds A on the gamepad until a career has begun, and keeps it held for a second
    Then the captain's papers are open
    When she lets A go and presses it again
    Then the papers are gone

  Scenario: The docked screen's keys wait for the papers
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    And she presses 2, which would open the Market from the docked screen
    Then the captain's papers are still open
    When she presses Esc
    Then she is docked at the capital, on the Overview
    When she presses Esc again
    Then she is flying

  # ---------- other captains ----------

  Scenario: A Thalm captain's papers are about the Thalm
    Given Juno Adeyemi is at the title screen
    When she opens Advanced world generation
    And she chooses a Thalm captain
    And she names the seed "tide", generates the galaxy, and stops at her papers
    Then the captain's papers are open
    And they say she is Thalm, one of the choirfish, a finned swimmer that steers by song, of 180 kg and a length of 2.6 m
    And they give her people's two traits, Hail-first and Post-scarcity, and what each means
    And they name a civilisation founded by the Thalm, and her standing with it, Neutral (10)
    And they say her ship is a Wren Skiff, built by Halvorsen Yards, and paid off, mostly
    And their button reads "Continue to dock [Enter]"
    When she presses Enter
    Then she is docked at the capital, on the Overview

  Scenario: The papers agree with the encyclopedia and the ship console
    Given Juno Adeyemi is at the title screen
    When she starts a new game in galaxy 21
    And she notes what her papers say, and goes to the dock
    And she casts off and presses I
    Then the ship console gives the same hull, armour, shield, hold, and crew as her papers
    When she looks up her people
    Then the entry describes her people in the same words, and with the same size, as her papers
    When she opens the Encyclopedia Galactica's civilisations
    Then it gives the same standing with her own civilisation

  # ---------- when the papers stay shut ----------

  Scenario: Continue on the title screen shows no papers
    Given Juno Adeyemi, a new captain in galaxy 21
    And she has cast off from the capital, which saves the game
    When she opens the game afresh and presses Continue on the title screen
    Then no papers are shown
    And she is flying, in the same system on the same day

  Scenario: Loading the last save from the menu shows no papers
    Given Juno Adeyemi, a new captain in galaxy 21
    And she has cast off from the capital, which saves the game
    When she loses everything
    And she loads the last save from the menu
    Then no papers are shown
    And she is flying, in the same system on the same day

  Scenario: An imported career shows no papers
    Given Juno Adeyemi, a new captain in galaxy 21
    And she has cast off from the capital
    When she exports the career from the menu
    And she starts a new career in galaxy 5
    And she casts off and imports the exported text from the menu
    Then no papers are shown

  Scenario: The papers come once, not at every port
    Given Juno Adeyemi, a new captain in galaxy 21
    When she casts off and docks at the capital again
    Then no papers are shown
    And she is docked at the capital, on the Overview

  Scenario: A new career from the pause menu has papers of its own
    Given Juno Adeyemi, a new captain in galaxy 21
    And she has cast off from the capital
    When she opens New game from the pause menu and starts a new game in galaxy 5
    Then the captain's papers are open
    And they name the port she starts at in galaxy 5, not the one she left
