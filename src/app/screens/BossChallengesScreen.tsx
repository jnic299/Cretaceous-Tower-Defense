import { BOSSES } from '../../game/data/bosses';
import { MAPS } from '../../game/data/maps';
import { getSpecies } from '../../game/data/dinosaurs';
import { getTier } from '../../game/data/tiers';
import { effectiveArmor, scaledHp } from '../../game/systems/combatMath';
import { DinoSilhouette } from '../art/DinoSilhouette';
import { AmberBadge, Button, Chip, Stat } from '../components/Ui';
import { useProfile } from '../state/ProfileContext';

/**
 * The Boss Challenges. Arming one appends an extra round to whichever map is
 * played next, containing that animal and nothing else. One is armed at a
 * time, and the choice is stored on the profile, so it survives a reload and
 * applies to every map until it is stood down.
 */
export function BossChallengesScreen({ onBack }: { onBack: () => void }) {
  const { profile, selectBoss } = useProfile();
  const armed = profile.selectedBossId;

  return (
    <div className="screen page bosses">
      <header className="page__bar">
        <Button variant="ghost" onClick={onBack}>
          ‹ Back
        </Button>
        <div className="page__titles">
          <h2>The Boss Challenges</h2>
          <p>
            Arm one and it adds a final round to whichever operation you run next — that animal,
            alone, after the map's own last wave.
          </p>
        </div>
        <AmberBadge amount={profile.amber} />
      </header>

      <div className="scroll-area">
        {armed && (
          <div className="bosses__armed">
            <span>
              <strong>{BOSSES.find((b) => b.id === armed)?.name ?? armed}</strong> is armed. Every
              operation ends with it until you stand it down.
            </span>
            <Button variant="ghost" onClick={() => selectBoss(null)}>
              Stand down
            </Button>
          </div>
        )}

        <div className="armory__grid bosses__grid">
          {BOSSES.map((boss) => {
            const species = getSpecies(boss.species);
            const tier = getTier(boss.tier);
            const result = profile.bossResults[boss.id];
            const cleared = result?.defeatedOn ?? [];
            const isArmed = armed === boss.id;

            return (
              <article
                key={boss.id}
                className={`unit-card boss-card ${isArmed ? 'is-armed' : ''}`}
              >
                <div className="unit-card__art boss-card__art">
                  <DinoSilhouette species={boss.species} tier={boss.tier} height={118} />
                </div>

                <div className="unit-card__head">
                  <h3>{boss.name}</h3>
                  <span className="unit-card__title">{boss.title}</span>
                </div>

                <div className="unit-card__tags">
                  <Chip tone="rust">Boss round</Chip>
                  {isArmed && <Chip tone="amber">Armed</Chip>}
                  {cleared.length > 0 && (
                    <Chip tone="jade">
                      Put down on {cleared.length} of {MAPS.length}
                    </Chip>
                  )}
                </div>

                <p className="unit-card__desc">{boss.description}</p>

                <div className="statgrid unit-card__stats">
                  <Stat label="Health" value={scaledHp(species, tier).toLocaleString()} />
                  <Stat label="Armour" value={effectiveArmor(species, tier)} />
                  <Stat label="Gun range" value={species.weapon?.range ?? '—'} />
                  <Stat
                    label="Suppression"
                    value={species.weapon ? `${(species.weapon.stunMs / 1000).toFixed(1)}s` : '—'}
                  />
                  <Stat label="Reward" value={`${boss.amberReward} Amber`} />
                  <Stat label="Adds" value="1 final round" />
                </div>

                <div className="unit-card__pros">
                  {boss.threats.map((t) => (
                    <div key={t} className="pro pro--con">
                      <i className="pro__minus">−</i>
                      {t}
                    </div>
                  ))}
                  {boss.counters.map((c) => (
                    <div key={c} className="pro">
                      <i className="pro__plus">+</i>
                      {c}
                    </div>
                  ))}
                </div>

                <p className="flavor">{boss.flavor}</p>

                <div className="unit-card__foot">
                  <Button
                    variant={isArmed ? 'default' : 'primary'}
                    onClick={() => selectBoss(isArmed ? null : boss.id)}
                    block
                  >
                    {isArmed ? 'Stand down' : 'Arm challenge'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
