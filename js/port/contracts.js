'use strict';
// In port: the contract board.
// Signs the contract with this id from the board of the port the ship is docked at.
PORT.accept = function (id) {
  const j = boardJobs(PORT.loc).find(j => j.id === id); if (!j) return false;
  G.taken[id] = 1; G.jobs.push(j);
  note(`Accepted: ${j.desc}`);
  return true;
};
