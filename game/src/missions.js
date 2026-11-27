// Missions: three sorties with different goals, so each flight is a
// different set of decisions. Ring Run is a timed hoop course; Island Hop
// is two landings on two strips; Ember Courier is rings plus a landing on
// a tight fuel budget. The mission object owns the objective text, the
// ring list, the landing legs and the scoring.
import { CONFIG } from './config.js';
import { ringCourse, RUNWAYS } from './world.js';

export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    blurb: 'Thread all 6 sky rings, then land home. Fast and clean wins.',
    fuelStart: 100,
    rings: ringCourse('ring-run'),
    landings: [{ runway: RUNWAYS[0], afterRings: true }],
  },
  {
    id: 'island-hop',
    name: 'Island Hop',
    blurb: 'Land on Coral Strip, then bring her home. Two gentle touchdowns.',
    fuelStart: 100,
    rings: [],
    landings: [{ runway: RUNWAYS[1], afterRings: false }, { runway: RUNWAYS[0], afterRings: false }],
  },
  {
    id: 'courier',
    name: 'Ember Courier',
    blurb: 'Carry the ember-mail through 4 rings, then land home on 55% fuel.',
    fuelStart: 55,
    rings: ringCourse('courier'),
    landings: [{ runway: RUNWAYS[0], afterRings: true }],
  },
];

export function makeMissionState(mission) {
  return {
    mission,
    ringIndex: 0,
    landingIndex: 0,
    ringsDone: mission.rings.length === 0,
    score: 0,
    elapsed: 0,
    finished: false,
    legsDone: 0,
  };
}

export function missionObjective(state) {
  if (state.finished) return 'SORTIE COMPLETE — press R to fly again';
  if (!state.ringsDone) {
    return `Fly through ring ${state.ringIndex + 1} of ${state.mission.rings.length}`;
  }
  const leg = state.mission.landings[state.landingIndex];
  if (leg) return `Land on ${leg.runway.name} — slow, level, on the strip`;
  return 'Mission complete';
}

export function nextTargetText(state, plane) {
  if (state.finished) return null;
  if (!state.ringsDone) {
    const ring = state.mission.rings[state.ringIndex];
    const d = Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z);
    return `NEXT RING ${Math.round(d)} m`;
  }
  const leg = state.mission.landings[state.landingIndex];
  if (leg) {
    const d = Math.hypot(leg.runway.x - plane.x, leg.runway.z - plane.z);
    return `${leg.runway.name} ${Math.round(d)} m — GEAR DOWN, SLOW DOWN`;
  }
  return null;
}

// Called every frame while flying: ring passes, landing legs, scoring.
export function updateMission(state, plane, event) {
  let banner = null;
  if (!state.ringsDone) {
    const ring = state.mission.rings[state.ringIndex];
    const d = Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z);
    if (d < CONFIG.ringRadius + 4) {
      state.ringIndex += 1;
      state.score += CONFIG.ringScore;
      banner = `RING ${state.ringIndex} — +${CONFIG.ringScore}`;
      if (state.ringIndex >= state.mission.rings.length) {
        state.ringsDone = true;
        banner = state.mission.landings.length ? 'ALL RINGS — NOW LAND!' : 'ALL RINGS!';
      }
    }
  }
  if (event && event.type === 'landed') {
    const leg = state.mission.landings[state.landingIndex];
    if (leg && event.runway === leg.runway) {
      const perfect = Math.abs(event.verticalSpeed) < 2 && event.speed < 26;
      const gain = CONFIG.landingScore + (perfect ? CONFIG.perfectLandingBonus : 0);
      state.score += gain;
      state.landingIndex += 1;
      state.legsDone += 1;
      banner = perfect
        ? `PERFECT LANDING on ${leg.runway.name} — +${gain}`
        : `LANDED on ${leg.runway.name} — +${gain}`;
      if (state.landingIndex >= state.mission.landings.length) {
        state.finished = true;
        const timeBonus = Math.max(0, 3000 - Math.round(state.elapsed) * 10);
        state.score += timeBonus;
        banner = `SORTIE COMPLETE! Score ${state.score} (time bonus +${timeBonus})`;
      }
    } else {
      banner = `Landed on ${event.runway.name} — not this leg's strip`;
    }
  }
  return banner;
}
