import type { BossDef, ChallengeDef, MapDef, MatchResult } from '../game/types';
import type { PlayerProfile } from '../persistence/schema';
import { computeRewards } from './rewards';
import { emptyMapResult } from './profile';

export interface MatchCompletionOptions {
  /** The Boss Challenge armed for the run that just ended, if any. */
  boss?: BossDef;
  /**
   * Set when the run that just ended was the guided first match. Folded into
   * the same transition as the rewards so it cannot be overwritten by a
   * separate profile write landing afterwards.
   */
  completedTutorial?: boolean;
}

/**
 * Folds a finished match into a profile. Pure: takes a profile and a result,
 * returns the new profile plus the result enriched with what was actually
 * awarded. Keeping it pure is what makes the reward rules testable, and
 * keeping it a *single* transition is what makes end-of-match state safe.
 */
export function applyMatchResult(
  profile: PlayerProfile,
  result: MatchResult,
  map: MapDef,
  challenge?: ChallengeDef,
  options: MatchCompletionOptions = {},
): { profile: PlayerProfile; result: MatchResult } {
  const challengeDone = challenge ? profile.challengeResults[challenge.id]?.completed === true : false;

  const rewards = computeRewards(
    {
      map,
      victory: result.victory,
      objectiveHpRemaining: result.objectiveHpRemaining,
      objectiveHpMax: result.objectiveHpMax,
      wavesCleared: result.wavesCleared,
      bossesDefeated: result.bossesDefeated,
      challengeId: challenge?.id,
      challengeAmber: challenge?.amberReward,
      challengeAlreadyDone: challengeDone,
    },
    profile,
  );

  const previous = profile.mapResults[map.id] ?? emptyMapResult();
  const integrity = result.objectiveHpMax > 0 ? result.objectiveHpRemaining / result.objectiveHpMax : 0;

  const mapResults = {
    ...profile.mapResults,
    [map.id]: {
      stars: Math.max(previous.stars, rewards.stars),
      cleared: previous.cleared || result.victory,
      bestIntegrity: Math.max(previous.bestIntegrity, result.victory ? integrity : 0),
      plays: previous.plays + 1,
      wins: previous.wins + (result.victory ? 1 : 0),
      bestWave: Math.max(previous.bestWave, result.wavesCleared),
    },
  };

  // A Boss Challenge is recorded per map: putting T.O.D.D. down on Research
  // Outpost says nothing about whether he has been beaten on Caldera.
  const bossResults = { ...profile.bossResults };
  const boss = options.boss;
  if (boss) {
    const prev = bossResults[boss.id] ?? { defeatedOn: [], attempts: 0 };
    const defeated = result.victory && !prev.defeatedOn.includes(map.id);
    bossResults[boss.id] = {
      defeatedOn: defeated ? [...prev.defeatedOn, map.id] : prev.defeatedOn,
      attempts: prev.attempts + 1,
    };
  }

  const challengeResults = { ...profile.challengeResults };
  if (challenge) {
    const prev = challengeResults[challenge.id] ?? { completed: false, bestWave: 0, plays: 0 };
    challengeResults[challenge.id] = {
      completed: prev.completed || result.victory,
      bestWave: Math.max(prev.bestWave, result.wavesCleared),
      plays: prev.plays + 1,
    };
  }

  const seen = new Set(profile.codex.seen);
  const kills = { ...profile.codex.kills };
  for (const species of result.speciesSeen) seen.add(species);
  for (const [species, count] of Object.entries(result.killsBySpecies ?? {})) {
    const id = species as keyof typeof kills;
    kills[id] = (kills[id] ?? 0) + (count ?? 0);
  }

  // Paid once per map, the first time this boss is actually put down there.
  const bossAmber =
    boss && result.victory && !(profile.bossResults[boss.id]?.defeatedOn ?? []).includes(map.id)
      ? boss.amberReward
      : 0;

  const next: PlayerProfile = {
    ...profile,
    amber: profile.amber + rewards.amber + bossAmber,
    mapResults,
    challengeResults,
    bossResults,
    codex: { seen: [...seen], kills },
    stats: {
      ...profile.stats,
      kills: profile.stats.kills + result.kills,
      waves: profile.stats.waves + result.wavesCleared,
      matches: profile.stats.matches + 1,
      wins: profile.stats.wins + (result.victory ? 1 : 0),
      losses: profile.stats.losses + (result.victory ? 0 : 1),
      bosses: profile.stats.bosses + result.bossesDefeated,
      amberEarned: profile.stats.amberEarned + rewards.amber + bossAmber,
      supplySpent: profile.stats.supplySpent + Math.max(0, result.supplySpent ?? 0),
      unitsPlaced: profile.stats.unitsPlaced + Math.max(0, result.unitsPlaced ?? 0),
      upgrades: profile.stats.upgrades + Math.max(0, result.upgradesPurchased ?? 0),
      playTimeMs: profile.stats.playTimeMs + result.durationMs,
    },
    tutorialCompleted: profile.tutorialCompleted || options.completedTutorial === true,
    lastMapId: map.id,
    updatedAt: Date.now(),
  };

  return {
    profile: next,
    result: {
      ...result,
      stars: rewards.stars,
      amberEarned: rewards.amber + bossAmber,
      amberBreakdown: rewards.breakdown,
      newlyUnlockedStars: rewards.newStars,
    },
  };
}
