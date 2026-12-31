@screen
Feature: Screens
  Kit Ashby poses on every screen of the game. With ./run-tests.sh each scenario is played
  in Firefox at 1400 by 850 pixels unless it says otherwise, then photographed into
  tests/out under the name of its tag, and tests/out/index.html shows them all. A picture
  passes when its story finished without an error, the screen shows no "undefined" or
  "NaN", and the picture is not blank.

  @intro
  Scenario: The title screen
    Given Kit Ashby is at the title screen
    Then the screen reads cleanly

  @worldgen
  Scenario: Designing a trillion-star barred spiral
    Given Kit Ashby is at the title screen
    When she opens Advanced world generation
    And she chooses a barred spiral of a trillion stars
    Then the screen reads cleanly

  @worldgen2
  Scenario: Designing a small, ancient elliptical galaxy
    Given Kit Ashby is at the title screen
    When she opens Advanced world generation
    And she chooses an ancient elliptical galaxy of 10 thousand stars
    Then the screen reads cleanly

  @worldgen3
  Scenario: Choosing a captain of another species
    Given Kit Ashby is at the title screen
    When she opens Advanced world generation
    Then each of the 27 choices of the captain's species has its description wholly in sight, and moves no button, in windows 320 by 568, 420 by 860, 844 by 390, and 1400 by 850
    When she chooses a Thalm captain
    Then the screen reads cleanly

  @help
  Scenario: How to play
    Given Kit Ashby is at the title screen
    When she opens How to play
    Then the screen reads cleanly

  @fly
  Scenario: Flying out from the capital, with traffic about
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she thrusts for two seconds
    And a Kesh trader and a human patrol pass close by
    Then the screen reads cleanly

  @asked-first
  Scenario: Beside the capital, a Thalm trader asks for a hail before it takes offence
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    And a Thalm trader holds station 300 metres away
    When a second passes
    Then the screen reads cleanly

  @combat
  Scenario: Three raiders
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When three raiders close in
    And she targets the nearest and holds the trigger for a second and a half
    Then the screen reads cleanly

  @belt
  Scenario: Mining an asteroid belt
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she travels to the nearest system with an asteroid belt, in her own civilisation's space if she can
    And she lines up on an asteroid and holds the trigger for a second and a half
    Then the screen reads cleanly

  @classicplanet
  Scenario: Switching back to Classic during flight
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies close past the biggest planet in the system and zooms out a little
    And she switches to Classic graphics in flight
    Then the screen reads cleanly

  @planet
  Scenario: Close to a big planet
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies close past the biggest planet in the system and zooms out a little
    Then the screen reads cleanly

  @contrails
  Scenario: Contrails round a planet with moons and stations
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies close past a planet with moons and a station and zooms out a little
    Then the screen reads cleanly

  @cylinder
  Scenario: An O'Neill cylinder
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies up to the capital's O'Neill cylinder
    Then the screen reads cleanly

  @gate
  Scenario: A gate, marked by the gravitic assist
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies up to a gate
    Then the screen reads cleanly

  @transit
  Scenario: In the throat of a gate
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 3 transit wards
    And she has cast off from the capital
    And she is lined up at the gate to the first neighbouring system
    When she presses J
    And the crossing is a little past halfway through the tunnel
    Then the screen reads cleanly

  @gatepause
  Scenario: Out of the gate, the crossing summed up before the world moves on
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 3 transit wards
    And she carries 20 crates of food staples
    And she has cast off from the capital
    When she plots a route to the neighbouring capital and jumps through the first gate on it
    Then the screen reads cleanly

  @gatedamage
  Scenario: Out of a worn gate with a shaken hull, the window turns red
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 3 transit wards
    And she carries 20 crates of food staples
    And she has cast off from the capital
    When she plots a route to the neighbouring capital and jumps through the first gate on it, a rough link
    Then the screen reads cleanly

  @greatgate
  Scenario: A great gate in a multiple-star group, a neighbouring sun beyond it
    Given Kit Ashby began in a spiral galaxy of 100 thousand stars from seed 3
    And she has cast off from the capital
    When she travels to the nearest great gate in a multiple-star group and zooms out
    Then the screen reads cleanly

  @crawl
  Scenario: Crawling between the suns of a multiple-star group
    Given Kit Ashby began in a spiral galaxy of 100 thousand stars from seed 3
    And she has cast off from the capital
    When she crawls halfway to a neighbouring star of a multiple-star group
    Then the screen reads cleanly

  @nograv
  Scenario: The same gate with the gravitic assist off
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she flies up to a gate
    And she presses G
    Then the screen reads cleanly

  @rogue
  Scenario: A rogue planet, with no sun
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she travels to the nearest rogue planet and flies close past it
    Then the screen reads cleanly

  @icehold
  Scenario: The cold aliens of a rogue planet, docked in a large-class ship
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she travels to the nearest ice-hold on a rogue planet in an Atlas Freighter and docks
    Then the screen reads cleanly

  @papers
  Scenario: The captain's papers, at the start of a career
    Given Kit Ashby is at the title screen
    When she starts a new game in galaxy 424242
    Then the captain's papers are open
    And the screen reads cleanly

  @papers2
  Scenario: A Thalm captain's papers
    Given Kit Ashby is at the title screen
    When she opens Advanced world generation
    And she chooses a Thalm captain
    And she names the seed "tide", generates the galaxy, and stops at her papers
    Then the captain's papers are open
    And the screen reads cleanly

  @papers-narrow
  Scenario: The captain's papers on a phone
    Given a 420 by 860 pixel window
    And Kit Ashby is at the title screen
    When she starts a new game in galaxy 424242
    Then the captain's papers are open
    And the screen reads cleanly

  @overview
  Scenario: Docked at the capital
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    Then the screen reads cleanly

  @peoples
  Scenario: Five peoples at one port, each of them described
    Given Kit Ashby, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital
    When she travels to the nearest port where five peoples live, built by a people who are not the largest of them, and docks
    Then the screen reads cleanly

  @quarters
  Scenario: Aboard a Thalm port through the Human quarters
    Given Kit Ashby, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital
    When she travels to the nearest port built by the Thalm where Humans live, and docks
    Then the screen reads cleanly

  @market
  Scenario: The market, after buying food
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she buys 6 crates of food staples at the market
    Then the screen reads cleanly

  @market-narrow
  Scenario: The market on a phone
    Given a 420 by 860 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the services tab
    Then the services tab is wholly in sight in the row of tabs
    When she buys 6 crates of food staples at the market
    Then the market tab is wholly in sight in the row of tabs
    And in windows 320, 420, and 740 pixels wide every button of the market is 44 pixels or more each way, between the panel's left and right edges
    And in windows 320, 420, 740, 741, and 900 pixels wide the market has nothing to swipe sideways
    And the dotted line under each good's name is 2 pixels or less below its letters
    And the D-pad goes down from the first good's buttons to the last good's, a good or more at a time, and back up
    And the screen reads cleanly

  @cantina
  Scenario: The cantina
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the cantina tab and buys a stranger a drink
    Then the screen reads cleanly

  @jobs
  Scenario: The contract board, with a contract taken
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she accepts the first contract she can take on the board
    Then the screen reads cleanly

  @home-bounty
  Scenario: A bounty on the port's own system, signed
    Given Kit Ashby, a new captain in galaxy 35
    And 10 days pass
    And she docks at Annox Ring, a port in the capital's system
    And its contract board offers a bounty on 4 raiders in that same system, due in 12 days
    When she accepts it
    Then the screen reads cleanly

  @yard
  Scenario: The shipyard
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the yard tab
    Then the screen reads cleanly

  @outfit
  Scenario: The outfitter
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the outfit tab
    Then the screen reads cleanly

  @services
  Scenario: Station services
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the services tab
    Then the screen reads cleanly

  @alien
  Scenario: Supper in another people's market
    Given Kit Ashby, a new captain in galaxy 424242
    And she has plenty of food
    And she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    When she docks at the nearest port of another people
    And she opens the cantina tab
    Then the screen reads cleanly

  @tether
  Scenario: Trading through a cargo tether
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    And a settlement too harsh for Kit's crew lies within eight jumps
    And its people neither like nor dislike her
    When she flies there and docks
    And she opens the market tab
    Then the screen reads cleanly

  @map
  Scenario: The gate map after four jumps at random, with a route to the neighbouring capital
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 99 transit wards
    And she has cast off from the capital
    When she jumps through four gates picked at random
    And she opens the map and plots a route to the neighbouring capital
    Then the screen reads cleanly

  @map-small
  Scenario: The gate map in a small window
    Given a 900 by 700 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has 99 transit wards
    And she has cast off from the capital
    When she jumps through four gates picked at random
    And she opens the map and plots a route to the neighbouring capital
    Then the screen reads cleanly

  @galaxy
  Scenario: The whole galaxy, tilted
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she opens the map and glides out to the whole galaxy
    And she tilts the map with the down arrow
    Then the screen reads cleanly

  @zoom
  Scenario: Halfway out, the gate network fading into the galaxy
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she opens the map and rolls the wheel out until her gates fade into the galaxy
    And she tilts the map with the down arrow
    Then the screen reads cleanly

  @primitive
  Scenario: Landing among a people who have not yet left their world
    Given Kit Ashby, a new captain in galaxy 424242
    And she has plenty of food
    And she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has cast off from the capital
    When she travels to the nearest world with a primitive people and lands
    Then the screen reads cleanly

  @console
  Scenario: The captain's console
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she presses I
    Then the screen reads cleanly

  @warship
  Scenario: The captain's console aboard a warship from the cheat code
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat code "warship"
    And she presses I
    Then the screen reads cleanly

  @codex
  Scenario: The Encyclopedia Galactica's species, with every civilisation met and two etiquettes learnt
    Given Kit Ashby, a new captain in galaxy 424242
    And she has met every civilisation and learnt Vashti and Kesh etiquette
    And she has cast off from the capital
    When she presses I and opens the Encyclopedia Galactica's species
    Then the screen reads cleanly

  @news
  Scenario: The news, as far as it has reached
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she presses I and opens the news page
    Then the screen reads cleanly

  @land
  Scenario: A landing party comes back
    Given Kit Ashby, a new captain in galaxy 424242
    And she flies a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay
    And she has cast off from the capital
    And an uninhabited world of hazard 3 or 4 lies within eight jumps
    When she flies there and lands
    And she sends a landing party
    Then the screen reads cleanly

  @derelict
  Scenario: Boarding a derelict
    Given Kit Ashby, a new captain in galaxy 424242
    And she has plenty of food
    And she has cast off from the capital
    And a derelict drifts within eight jumps
    When she flies there and boards
    Then the screen reads cleanly

  @death
  Scenario: Ship lost
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When her ship is destroyed
    And the insurer's offer comes up a couple of seconds later
    Then the screen reads cleanly

  @lentskiff
  Scenario: Ship taken by mutineers, and a skiff lent
    Given Kit Ashby, a new captain in galaxy 424242
    And she has no food in the hold, 100,000 credits, and a crew morale of 10
    And she flies a Kestrel Interceptor with strafe engines
    And she has cast off from the capital
    When 3 days pass
    And the insurer's offer comes up
    Then the screen reads cleanly

  @nearthewreck
  Scenario: Ship taken by mutineers in a system with no port
    Given Kit Ashby, a new captain in galaxy 21
    And she has 2 deckhands and 100,000 credits
    And she has travelled gate by gate to Saris, 1 jump from the capital
    When her starved crew take the ship there
    And the insurer's offer comes up
    Then the screen reads cleanly

  @menu
  Scenario: The pause menu
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she presses Escape
    Then the screen reads cleanly

  @capitalyard
  Scenario: Capital ships at the capital's shipyard
    Given Kit Ashby, a new captain in galaxy 424242
    And she flies a Concord Fleet Carrier
    When she looks over the capital ships at the capital's shipyard
    Then the screen reads cleanly

  @hypertarget
  Scenario: The hyperdrive target on the gate map
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    And she flies a Concord Fleet Carrier
    And she has set a hyperdrive target on the map
    Then the screen reads cleanly

  @spool
  Scenario: A fleet carrier spooling its hyperdrive under fire
    Given Kit Ashby, a new captain in galaxy 424242
    And she carries plenty of food
    And she has cast off from the capital
    And she flies a Concord Fleet Carrier
    And her hyperdrive is set on a system that lies directly behind her
    And three raiders sit between her and the jump, firing on her
    When she presses J and the spool is a second in
    Then the screen reads cleanly

  @spool-narrow
  Scenario: The same spool in a window 800 pixels wide, the prompt clear of the bars
    Given a 800 by 700 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she carries plenty of food
    And she has cast off from the capital
    And she flies a Concord Fleet Carrier
    And her hyperdrive is set on a system that lies directly behind her
    And three raiders sit between her and the jump, firing on her
    When she presses J and the spool is a second in
    Then the prompt begins 8 pixels or more to the right of the three bars
    And the screen reads cleanly

  @deep
  Scenario: The giant cylinder in the dark, and its unfinished gate
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hull worldship" and "goto cylinder"
    And she zooms out a little
    Then the screen reads cleanly

  @strafe
  Scenario: A Bollard Tug strafing and backing off at once, up close
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat code "hull bollard"
    And she zooms right in and holds Q and S together
    Then the screen reads cleanly

  @missiles
  Scenario: A salvo coming in, flak firing back, missiles going out
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hull atlas" and "missiles conventional guided 6"
    And a flak turret is fitted to her ship
    And no other ships are about
    And she enters the cheat code "salvo 6 conventional"
    And she zooms out a little
    And she presses X and waits most of a second
    Then the screen reads cleanly

  @gamepad-phone
  Scenario: Flying on a phone in landscape, with a gamepad
    Given a 844 by 390 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has a gamepad connected
    And she has cast off from the capital
    When she pushes the left stick all the way up for 2 seconds
    Then the screen reads cleanly

  @gamepad-dock
  Scenario: Docked on a phone, the gamepad's outline on a button
    Given a 844 by 390 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has a gamepad connected
    When she presses RB on the gamepad
    And she presses down on the D-pad
    Then the screen reads cleanly

  @modules
  Scenario: Habitats, barracks and drones at the outfitter
    Given Kit Ashby, a new captain in galaxy 424242
    And she flies a Concord Fleet Carrier
    When she looks over the modules at an outfitter

  @giant
  Scenario: Drones come back from a gas giant
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    And she flies an Ironside Cruiser with a Drone factory
    And a gas giant with nobody living there lies within eight jumps
    When she takes station over the giant
    And she sends the drones down
    Then the screen reads cleanly

  @blackhole
  Scenario: Beside a black hole, its no-go ring marked
    Given Kit Ashby, a new captain in galaxy 424242
    When she enters the cheat code "goto blackhole"
    And she flies in until the black hole and its no-go ring fill the view
    Then the screen reads cleanly

  @neutronstar
  Scenario: A neutron star and its smaller no-go ring
    Given Kit Ashby, a new captain in galaxy 424242
    When she enters the cheat code "goto neutron-star"
    And she flies in until the neutron star and its no-go ring fill the view
    Then the screen reads cleanly

  @binary
  Scenario: Twin suns of a binary system
    Given Kit Ashby, a new captain in galaxy 424242
    When she enters the cheat code "goto binary-system"
    And she flies in until both suns are in view
    Then the screen reads cleanly

  @ternary
  Scenario: The minimap of a ternary system, with its distant third sun
    Given Kit Ashby, a new captain in galaxy 424242
    When she enters the cheat code "goto ternary-system"
    And she flies in until the close pair is in view
    Then the screen reads cleanly

  @map-close
  Scenario: The gate map zoomed right in, on a large screen
    Given a 2560 by 1440 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she opens the map and zooms it all the way in
    Then the screen reads cleanly

  @tactical-hud
  Scenario: The Tactical HUD in a fight, with a Tactician aboard
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hud tactical" and "crew tactician"
    And three raiders, a human patrol, a human trader, and a void-ray are within 2,000 m
    And she targets the human patrol
    Then the screen reads cleanly

  @etiquette-zones
  Scenario: The zones a Tactician marks round five peoples' ships
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hud tactical" and "crew tactician"
    And a Thalm trader, a Quiet trader, a Vashti trader, a Kesh trader, and an Oru trader are within 2,000 m
    And she closes on the Quiet trader at 250 metres a second
    Then the screen reads cleanly

  @mining-hud
  Scenario: The Mining HUD over an asteroid field, with superior sensors
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hud mining" and "sensors 3"
    And a field of asteroids drifts in, one hiding a xeno-artifact
    Then the screen reads cleanly

  @pilot
  Scenario: A pilot at the helm, burning out of the capital
    Given Kit Ashby, a new captain in galaxy 424242
    And a pilot, Tamsin Okoro, has signed on
    And she has cast off from the capital
    When she sets course for the port farthest from her and engages the autopilot for one second
    Then the screen reads cleanly

  @cook
  Scenario: The console's crew page, with a cook and no galley to cook in
    Given Kit Ashby, a new captain in galaxy 424242
    And a cook, Odile Marchetti, has signed on
    And she has cast off from the capital
    When she presses I and opens the crew page
    Then the screen reads cleanly

  @galley-hand
  Scenario: The console's crew page, with a Galley, a deckhand to work it, and no cook
    Given Kit Ashby, a new captain in galaxy 424242
    And a Galley is fitted to her ship
    And she has cast off from the capital
    When she presses I and opens the crew page
    Then the screen reads cleanly

  @encyclopedia
  Scenario: The Encyclopedia Galactica's index, with a name half typed
    Given Kit Ashby, a new captain in galaxy 424242
    And she has met every civilisation and learnt Vashti and Kesh etiquette
    And she has cast off from the capital
    When she presses I and opens the Encyclopedia Galactica
    And she types "ke" in the box
    Then the screen reads cleanly

  @entry-species
  Scenario: Who the Kesh are, with their etiquette learnt and their links below
    Given Kit Ashby, a new captain in galaxy 424242
    And she has met every civilisation and learnt Vashti and Kesh etiquette
    And she has cast off from the capital
    When she presses I and looks up the Kesh
    Then the screen reads cleanly

  @entry-system
  Scenario: Where a star is, after four jumps at random
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 99 transit wards
    And she has cast off from the capital
    When she jumps through four gates picked at random
    And she presses I and looks up the capital's system
    Then the screen reads cleanly

  @entry-unmet
  Scenario: A species not yet contacted
    Given Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she follows a link to a major species she has not met
    Then the screen reads cleanly

  @market-gist
  Scenario: The market, with the pointer resting on a good
    Given Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the market tab
    And she rests the pointer on Electronics
    Then the line stands above Electronics, clear of the pointer
    And the screen reads cleanly

  @entry-narrow
  Scenario: A good's entry on a phone, opened from the market
    Given a 420 by 860 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has 250,000 credits
    When she opens the market tab
    And she presses the link on Electronics
    Then the screen reads cleanly

  # The five below are plan-from-the-dock.feature's. In galaxy 21 the capital's board offers,
  # on day 0, courier runs to Akux Claim Station (Akux) and to Gen-ship Zanli (Vecotal), one
  # gate apart, a delivery to Darorpri, and a courier run to Belrha.

  @dock-map
  Scenario: The gate network over the dock, with the board's offers marked and one picked
    Given Kit Ashby, a new captain in galaxy 21
    When she presses M and picks Akux
    Then the side panel has a "Back to port [M]" button at its top
    And the screen reads cleanly

  @dock-map-narrow
  Scenario: The gate network over the dock on a phone
    Given a 420 by 860 pixel window
    And Kit Ashby, a new captain in galaxy 21
    When she presses M and picks Akux
    Then the side panel has a "Back to port [M]" button at its top
    And the side panel scrolled to its end still shows its "Back to port [M]" button, on top of the panel
    And the screen reads cleanly

  @route-stops
  Scenario: Two courier runs along one route, with days to spare
    Given Kit Ashby, a new captain in galaxy 21
    And she has accepted the courier runs to Akux Claim Station and to Gen-ship Zanli
    When she presses M and picks Akux
    And she clicks "Plot route here"
    And she picks Vecotal and clicks "Add to route"
    Then her route has 2 stops, Akux and then Vecotal, of 5 jumps and 39 days in gates
    And the screen reads cleanly

  @route-late
  Scenario: A route with a stop 10 days late, in red
    Given Kit Ashby, a new captain in galaxy 21
    When she presses M and picks Darorpri
    And she clicks "Plot route here"
    And she picks Belrha and clicks "Add to route"
    Then under Belrha, the offer of a courier run is marked "offer", 10 days late, in red
    And the screen reads cleanly

  @jobs-route
  Scenario: The contract board, with two runs on one route
    Given Kit Ashby, a new captain in galaxy 21
    And she has accepted the courier runs to Akux Claim Station and to Gen-ship Zanli
    When she opens the contracts tab
    And she clicks "Plot route" beside the run to Akux Claim Station
    And she clicks "Add to route" beside the run to Gen-ship Zanli
    Then the run to Gen-ship Zanli reads "On your route: arrive day 39, 6 days to spare"
    And the screen reads cleanly

  # nothing-in-the-way.feature's: the message that "Add to route" gives, over the map.

  @map-message
  Scenario: A message over the gate network on a phone, clear of the heading and the side panel
    Given a 420 by 860 pixel window
    And Kit Ashby, a new captain in galaxy 21
    And she has accepted the courier runs to Akux Claim Station and to Gen-ship Zanli
    When she presses M and picks Akux
    And she clicks "Plot route here"
    And she picks Vecotal and clicks "Add to route"
    Then a message stands over the map, clear of its heading, its scale, and the side panel
    And a click on the message goes through it to the map
    And the screen reads cleanly

  @hints-narrow
  Scenario: The flight view 800 pixels wide, with 3 rows of hints clear of the readouts and the prompt
    Given a 800 by 700 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has cast off from the capital
    When she enters the cheat codes "hud tactical" and "hud mining"
    And she parks beside the capital
    Then the prompt on screen reads "[F] Dock at"
    And the screen reads cleanly

  @hints-narrow-gamepad
  Scenario: The same view with a gamepad, its buttons named in the hints
    Given a 800 by 700 pixel window
    And Kit Ashby, a new captain in galaxy 424242
    And she has a gamepad connected
    And she has cast off from the capital
    When she enters the cheat codes "hud tactical" and "hud mining"
    And she presses Y on the gamepad
    And she parks beside the capital
    Then the prompt on screen reads "[A] Dock at"
    And the screen reads cleanly

  # The two below are a-way-back.feature's. In galaxy 21, Vorak lies 2 hyperdrive jumps and 79
  # light-years from the capital, Sarsarmi, by way of Talgolgol.

  @way-back
  Scenario: The gate network two hyperdrive jumps out, with the arrow home picked
    Given Kit Ashby, a new captain in galaxy 21
    And she has cast off from the capital
    And she enters the cheat code "warship"
    And she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she opens the map
    And she clicks the arrow home
    Then Talgolgol is marked "Jumped from" beside its name
    And the arrow reads "Home · Sarsarmi · 79 ly away"
    And the screen reads cleanly

  @way-back-small
  Scenario: The arrow home on a phone, clear of the side panel
    Given a 390 by 780 pixel window
    And Kit Ashby, a new captain in galaxy 21
    And she has cast off from the capital
    And she enters the cheat code "warship"
    And she has jumped by hyperdrive to Talgolgol and on to Vorak, with the galley kept full and the crew paid
    When she opens the map
    Then every arrow and mark on the map is clear of the side panel
    When she taps the arrow home
    Then Sarsarmi is the one picked
    And the screen reads cleanly
