import type { BossHudState } from '../../../game/events';

/**
 * The Boss Challenge health meter, across the top of the match screen.
 *
 * A boss carries tens of thousands of health, which a 78px bar over its head
 * cannot show moving — and the player's attention needs to be on their own
 * line while it is being shelled, not on the animal. So the bar comes off the
 * animal and goes somewhere it can be read without looking away.
 */
export function BossMeter({ boss }: { boss: BossHudState }) {
  const pct = boss.hpMax > 0 ? Math.max(0, Math.min(1, boss.hp / boss.hpMax)) : 0;
  const tone = pct > 0.5 ? 'healthy' : pct > 0.2 ? 'hurt' : 'critical';

  return (
    <section
      className="boss-meter"
      role="status"
      aria-label={`${boss.name} health: ${Math.round(pct * 100)} percent`}
    >
      <header className="boss-meter__head">
        <div className="boss-meter__id">
          <span className="boss-meter__name">{boss.name}</span>
          <span className="boss-meter__title">{boss.title}</span>
        </div>
        <div className="boss-meter__status">
          {boss.incoming > 0 && (
            <span className="boss-meter__flag boss-meter__flag--incoming">
              {boss.incoming === 1 ? 'Round incoming' : `${boss.incoming} rounds incoming`}
            </span>
          )}
          {boss.suppressed > 0 && (
            <span className="boss-meter__flag boss-meter__flag--suppressed">
              {boss.suppressed} offline
            </span>
          )}
          <span className="boss-meter__hp">
            {boss.hp.toLocaleString()} <em>/ {boss.hpMax.toLocaleString()}</em>
          </span>
        </div>
      </header>

      <div className="boss-meter__track">
        <div className={`boss-meter__fill is-${tone}`} style={{ width: `${pct * 100}%` }} />
        {/* Quarter marks, so progress is legible on a bar this wide. */}
        {[0.25, 0.5, 0.75].map((m) => (
          <span key={m} className="boss-meter__notch" style={{ left: `${m * 100}%` }} />
        ))}
      </div>
    </section>
  );
}
