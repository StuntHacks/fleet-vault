import { useRef } from "react";
import { findBattle, getConditionNodes, getGalaxyUnlocks } from "../../lib/battles";
import { Solution, SolutionFlag, SolutionUpdate } from "../../lib/types";
import styles from "./solution.module.scss";

const getUnlockName = (galaxyId: number, unlock: string) => {
    const u = getGalaxyUnlocks(galaxyId).find((g) => g.code === unlock);

    if (!u) return unlock;
    return `${u.name} (${u.code})`;
}

export const formatStats = (stats: number) => `${Number.isInteger(stats) ? stats.toFixed(1) : stats}x`;

export const UPDATE_LABELS: Record<string, string> = {
    fr_committed: "FR committed",
    hazard_nodes: "Hazards",
    support_nodes: "Supports",
    boss_alive: "Boss",
    unlocks: "Required unlocks",
    purchases: "Ship selection",
    shots: "Shots",
    fr_total: "Total FR",
    boss_damage: "Damage done",
    notes: "Notes",
};

export const formatUpdate = (s: Solution, key: string, value: unknown): string => {
    const { hazards, supports } = getConditionNodes(findBattle(s.galaxy_id, s.battle_id));
    const nodeLabel = (nodes: { id: string, label: string }[], id: string) => nodes.find((n) => n.id === id)?.label ?? id;

    if (key === "boss_alive") return value ? "Alive" : "Dead";
    if (key === "hazard_nodes") return (value as string[]).map((id) => nodeLabel(hazards, id)).join(", ");
    if (key === "support_nodes") return (value as string[]).map((id) => nodeLabel(supports, id)).join(", ");
    if (key === "unlocks") return (value as string[]).map((u) => getUnlockName(s.galaxy_id, u)).join(", ");
    if (key === "purchases") return Object.entries(value as Record<string, string>).map(([node, ship]) => `${node}: ${ship}`).join(", ");

    return String(value);
};

const getBossInfo = (s: Solution) => {
    if (s.boss_alive === false) return "Boss dead";
    if (s.shots) return s.shots === 1 ? "Oneshot" : `${s.shots} ${s.chain.length ? "runs" : "shots"}`;
    if (s.boss_alive) return "Boss alive";
    return null;
}

export function Extras({ solution: s }: { solution: Solution }) {
    const purchases = Object.entries(s.purchases ?? {});

    return (
        <>
            {purchases.length > 0 && (
                <div className={styles.unlocks}>
                    <strong>Ship selection: </strong>
                    {purchases.map(([node, name], index) => (
                        <span key={`${s.id}-${node}-${index}`}>{node}: {name}</span>
                    ))}
                </div>
            )}
            {(s.unlocks?.length > 0) && (
                <div className={styles.unlocks}>
                    <strong>Required unlocks: </strong>
                    {s.unlocks.map((unlock, index) => (
                        <span key={`${s.id}-${unlock}-${index}`}>{getUnlockName(s.galaxy_id, unlock)}</span>
                    ))}
                </div>
            )}
        </>
    );
}

export function SolutionEntry({ solution, obsolete = false, onOpen, preloadImages, isAdmin, battleName, flags, updates, viewers }: { solution: Solution, obsolete?: boolean, onOpen: (s: Solution) => void, preloadImages: boolean, isAdmin: boolean, battleName?: string, flags?: SolutionFlag[], updates?: SolutionUpdate[], viewers?: string[] }) {
    const s = solution;
    const chained = s.chain.length > 0;
    const perShot = !chained && !!s.shots && s.shots > 1;
    const bossInfo = getBossInfo(s);
    const purchases = Object.entries(s.purchases ?? {});
    const verified = s.verified_at != null;
    const noHazard = !s.hazards && getConditionNodes(findBattle(s.galaxy_id, s.battle_id)).hazards.length > 0;
    const hasData = s.pinned || verified || s.support || s.hazards || noHazard || !!bossInfo || s.non_standard || obsolete;

    const pressedAt = useRef<{ x: number, y: number } | null>(null);
    const open = (e: React.MouseEvent) => {
        const start = pressedAt.current;
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return;
        onOpen(s);
    };

    return (
        <div
            id={`solution-${s.id}`}
            className={`${styles.solution} ${obsolete ? styles.obsolete : ""} ${s.flagged && isAdmin ? styles.flagged : ""}`}
            role="button"
            tabIndex={0}
            onMouseDown={(e) => { pressedAt.current = { x: e.clientX, y: e.clientY }; }}
            onClick={open}
            onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                e.preventDefault();
                onOpen(s);
            }}
        >
            <div className={styles.screenshot}>
                {solution.screenshot_url && preloadImages && <img src={solution.thumbnail_url ?? solution.screenshot_url} loading="lazy" alt="Solution screenshot" />}
                {!!viewers?.length && <span className={styles.viewers}>
                    {viewers.join(", ")}
                </span>}
                <div className={styles.info}>
                    <span className={styles.stats} title="Combat stats">
                        {formatStats(s.combat_stats)}
                    </span>
                    {chained ? (
                        <span className={styles.resources} title="FR used in all runs">
                            {s.fr_total}
                            <span className={styles.small}> FR total</span>
                        </span>
                    ) : (
                        <span className={styles.resources} title={perShot ? 'FR used per shot / committed' : 'FR used / committed'}>
                            {s.fr_used}
                            {s.fr_committed != null && <span className={styles.small}> / {s.fr_committed}</span>}
                            <span className={styles.small}> FR{perShot && '/shot'}</span>
                        </span>
                    )}
                </div>
            </div>
            {(battleName || hasData || purchases.length > 0 || s.unlocks?.length > 0 || s.notes || !!flags?.length || !!updates?.length) && (
                <div className={styles.details}>
                    {battleName && <div className={styles.battleLabel}>{battleName}</div>}
                    {hasData && (
                        <div className={styles.data}>
                            {(s.pinned || verified || s.support || s.hazards || noHazard || obsolete) && (
                                <div className={styles.modifiers}>
                                    {s.pinned && <span className={styles.obsoleteLabel}>Pinned</span>}
                                    {verified && <span className={styles.verified}>Verified</span>}
                                    {s.support && <span className={styles.support}>Support</span>}
                                    {s.hazards && <span className={styles.hazard}>Hazard</span>}
                                    {noHazard && <span className={styles.obsoleteLabel}>No hazard</span>}
                                    {obsolete && <span className={styles.obsoleteLabel}>Obsolete</span>}
                                </div>
                            )}
                            {bossInfo && (
                                <div className={styles.bossInfo}>
                                    <span>{bossInfo}</span>
                                </div>
                            )}
                            {s.non_standard && <span className={styles.nonStandard}>Non-standard path</span>}
                        </div>
                    )}
                    <Extras solution={s} />
                    {s.notes &&
                        <div className={styles.notes}>
                            <strong>Notes: </strong>{s.notes}
                        </div>
                    }
                    {!!flags?.length && (
                        <div className={styles.flagReasons}>
                            <strong>Flag reasons: </strong>
                            {flags.map((f) => <span key={f.id}>{f.reason}</span>)}
                        </div>
                    )}
                    {!!updates?.length && (
                        <div className={`${styles.flagReasons} ${styles.updates}`}>
                            <strong>Suggested changes: </strong>
                            {updates.map((u) => (
                                <span key={u.id}>
                                    {Object.entries(u.changes).map(([key, value]) => (
                                        <span key={key}>{UPDATE_LABELS[key] ?? key}: {formatUpdate(s, key, value)}</span>
                                    ))}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
