'use strict';
// The numbers that keep one full test run within a small computer (tests/stories/fits-in-memory.feature).
// This is the only place they are written; the runner, the workers, and the unit tests read them here.
module.exports = {
  heapMB: 700,           // the memory a worker that plays the stories may fill with the game, before it tidies up
  collections: 4,        // the collections after each tick when a record is let go: a closed page is freed one link at each
  pages: 10,             // the games a measuring worker plays before it writes its coverage record out and forgets it
  programMs: 180000,     // the time a program that a story starts has to finish
  screenStepMs: 180000,  // the time a step of a screen photographed in a browser has
  stepMs: 60000          // the time every other step has
};
