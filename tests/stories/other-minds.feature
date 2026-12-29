Feature: Other minds
  Every species has its own etiquette, and translators don't always help. A slip can
  turn a friendly ship hostile; a hail can sometimes talk it down. And every ship a
  captain destroys is remembered by someone.

  The slips below are made in open space, to a people that does not know her, where a ship
  takes offence at once. Beside a gate or a port, and among friends, a Hail-first or Perimeter
  people asks first (room-at-the-gate.feature).

  Background:
    Given Priya Nair, a new captain in galaxy 21
    And she has cast off with no translator, crew or facilities

  Scenario Outline: Learning <species> etiquette the hard way
    Given she has flown a minute out into open space, 3,000 from any port or gate
    And a <species> trader is 200 metres away
    When she <slip>
    Then the <species> ship takes offence or warns her off
    And her encyclopedia now explains <species> etiquette

    Examples:
      | species | slip                       |
      | Vashti  | races past it              |
      | Kesh    | fires her guns nearby      |
      | Thalm   | comes close without a hail |
      | Quiet   | lingers too close          |
      | Oru     | targets it and scans it    |

  Scenario: A patient hail can talk down an angry captain
    Given Priya has a translator matrix and her own civilisation thinks highly of her
    And an angry trader of her own civilisation is 300 metres away
    When she keeps hailing it
    Then it eventually stands down

  Scenario: The Thalm expect to be greeted
    Given a Thalm trader is 300 metres away
    When she targets it and hails
    Then the Thalm ship has been greeted

  Scenario: Every kill is remembered
    When Priya destroys a trader of her own civilisation
    Then her own civilisation thinks much less of her
    When she destroys a raider
    Then the raider had been hostile to her all along
    And her own civilisation thinks better of her
