'use strict';
// In port: the contract board.
// Signs the contract with this id from the board of the port the ship is docked at.
PORT.accept = function (id) {
  const j = boardJobs(PORT.loc).find(j => j.id === id); if (!j) return false;
  G.taken[id] = 1; if (j.pax) j.sp = PORT.loc.sp; G.jobs.push(j);
  note(`Accepted: ${j.desc}`);
  if (j.type === 'bounty' && j.sys === PORT.loc.sys) { // the pack is already there, waiting for her to leave the dock
    j.left = j.count; j.spawned = true; putOutPack(j);
    note(`Bounty target located in ${SYS(j.sys).name}, waiting for you to leave the dock. Marked red on radar.`);
  }
  return true;
};
