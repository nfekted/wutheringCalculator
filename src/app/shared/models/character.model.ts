import { Amplification, CharacterResults, HitResult, Levels, Stats, calculateEchoResults, calculateResults, emptyResults } from "../../core/damage-engine";
import { CharacterData, Hit, RotationStep } from "../../data/character-data.model";
import { EchoData, EchoSlot } from "../../data/echos/echo-data.model";
import { getEcho } from "../../data/echos";
import { chainData } from "../../core/resonance-chain";
import { BaseStats, StatSource, chainModifier, echoModifier, emptyModifier, finalStats, forteModifier, mainSlotModifier, sonataModifier, sonataPieces, sumModifiers, weaponModifier } from "../../core/stat-engine";
import { WeaponSlot } from "../../data/weapons/weapon-data.model";
import { getWeapon } from "../../data/weapons";
import { CharacterSave } from "./character-save.model";

export class Character implements Stats {
    index: number;
    /** The data with the active Resonance Chain nodes applied (see `chainData`); `baseData` is the one of S0 */
    data: CharacterData;
    baseData: CharacterData;
    name: string;

    /** Healing or damage view of the echo comparator */
    showHealing: boolean;
    hpScale: boolean;
    defScale: boolean;
    erScale: boolean;

    dmg: number = 0;
    hp: number = 0;
    def: number = 0;
    cChance: number = 5;
    cDmg: number = 150;
    elementalBonus: number = 0;
    basicBonus: number = 0;
    heavyBonus: number = 0;
    skillBonus: number = 0;
    liberationBonus: number = 0;
    echoBonus: number = 0;
    /** From the main slot Echo (see Stats) */
    echoHitBonus: number = 0;
    coordinatedBonus: number = 0;
    outroBonus: number = 0;
    healingBonus: number = 0;
    energyRegen: number = 100;

    /** Active way of playing, as an index in `data.modes` */
    mode: number = 0;

    /** Hits chosen for the Rotation build between the intro and the outro; null until edited (only the intro and the outro; the default of `data.rotationBuild` is imported on demand) */
    rotationBuild: RotationStep[] | null = null;

    /** The 5 Echo slots, the first is the main one; null is an empty slot */
    echoSet: (EchoSlot | null)[] = [null, null, null, null, null];

    /** Equipped weapon (of the weapon type of the character) and its rank; null without one */
    weapon: WeaponSlot | null = null;

    /** Resonance Chain (0 to 6); each node needs the previous ones, so S3 has S1 to S3 active */
    chain: number = 0;

    /** Favorites stay in the tab strip; the others are opened from the list of saved characters */
    favorite: boolean = false;

    /** What each source adds to the attributes, as last applied (empty without a base); shown in the breakdown of each attribute */
    statSources: StatSource[] = [];

    levels: Levels = { basic: 1, skill: 1, liberation: 1, intro: 1, forte: 1 };
    results: CharacterResults = emptyResults();
    /** Hits of the Echo Skill of the main Echo, one per way of casting it; empty without a main Echo */
    echoResults: HitResult[] = [];

    constructor(index: number, data: CharacterData, load?: CharacterSave) {
        this.index = index;
        this.data = this.baseData = data;
        this.name = data.name;
        this.showHealing = data.hasHealing && !data.primaryDamage;
        this.hpScale = data.hpScale;
        this.defScale = data.defScale;
        this.erScale = data.erScale ?? false;

        if (load) {
            this.dmg = load.dmg;
            this.def = load.def;
            this.hp = load.hp;
            this.cChance = load.cChance;
            this.cDmg = load.cDmg;
            this.skillBonus = load.skillBonus;
            this.basicBonus = load.basicBonus;
            this.heavyBonus = load.heavyBonus;
            this.liberationBonus = load.liberationBonus;
            this.elementalBonus = load.elementalBonus;
            this.healingBonus = load.healingBonus;
            this.echoBonus = load.echoBonus ?? 0;
            this.energyRegen = load.energyRegen ?? 100;
            this.mode = load.mode ?? 0;
            this.rotationBuild = load.rotationBuild ?? null;
            // Saves from before the Resonance Chain start at S0; invalid values are clamped to 0-6
            const chain = Math.round(Number(load.chain));
            this.chain = Number.isFinite(chain) ? Math.min(Math.max(chain, 0), 6) : 0;
            // Saves from before the levels were stored keep every level at 1; invalid values are clamped to 1-10
            for (const key of Object.keys(this.levels) as (keyof Levels)[]) {
                const level = Math.round(Number(load.levels?.[key]));
                this.levels[key] = Number.isFinite(level) ? Math.min(Math.max(level, 1), 10) : 1;
            }
            // A slot whose Echo, or whose Sonata on that Echo, no longer exists comes back empty
            this.echoSet = this.echoSet.map((_, i) => {
                const slot = load.echoSet?.[i];
                return slot && getEcho(slot.echo)?.sonatas.includes(slot.sonata) ? slot : null;
            });
            // A weapon that no longer exists, of another type or with an invalid rank comes back empty
            const weapon = load.weapon && getWeapon(load.weapon.id);
            this.weapon = weapon && weapon.type === data.weapon && [1, 2, 3, 4, 5].includes(load.weapon!.rank) ? { ...load.weapon! } : null;
            this.name = load.name;
            this.favorite = load.favorite ?? false;
        }
        this.data = chainData(this.baseData, this.chain);
        this.applyEchoSet();
        this.calculate();
    }

    /**
     * With the base known, the attributes the Echos change come from the base, the Echo Set and the always active Sonata bonuses;
     * the others keep the typed value. A Sonata bonus that asks for an Energy Regen is checked against the final one without it
     */
    applyEchoSet() {
        if (!this.hasBase) return;
        const type = this.data.type;
        const passive = emptyModifier();
        passive.add.energyRegen = this.data.passiveStats?.energyRegen ?? 0;
        const sources = (energyRegen: number): StatSource[] => [
            ...this.echoSet.flatMap((slot, i): StatSource[] => slot ? [{ kind: 'echo', id: slot.echo, slot: i + 1, modifier: echoModifier(slot, type) }] : []),
            { kind: 'mainSlot', id: this.echoSet[0]?.echo, modifier: mainSlotModifier(this.echoSet[0], this.data.id, type) },
            { kind: 'weapon', modifier: weaponModifier(this.weapon, type) },
            { kind: 'chain', modifier: chainModifier(this.baseData, this.chain) },
            { kind: 'forte', modifier: forteModifier(this.baseData) },
            { kind: 'passive', modifier: passive },
            ...[...sonataPieces(this.echoSet)].map(([id, pieces]): StatSource =>
                ({ kind: 'sonata', id, pieces, modifier: sonataModifier(this.echoSet.filter(slot => slot?.sonata === id), type, energyRegen) })),
        ];
        const total = (list: StatSource[]) => sumModifiers(list.map(source => source.modifier));
        const first = finalStats(this.baseStats, total(sources(0)), this);
        this.statSources = sources(first.energyRegen);
        Object.assign(this, finalStats(this.baseStats, total(this.statSources), this));
        const fromRegen = this.data.atkFromEnergyRegen;
        if (fromRegen) this.dmg += Math.round(Math.min(fromRegen.max, Math.max(0, this.energyRegen - fromRegen.over) * fromRegen.per));
    }

    /** Changes the Resonance Chain (0 to 6): the data of its nodes, then the attributes and the results */
    setChain(chain: number) {
        this.chain = Math.min(6, Math.max(0, chain));
        this.data = chainData(this.baseData, this.chain);
        this.applyEchoSet();
        this.calculate();
    }

    calculate() {
        this.results = calculateResults(this.data, this, this.levels, this.mode);
        this.echoResults = calculateEchoResults(this.mainEcho?.skill.hits ?? [], this, this.data.type);
    }

    /** Echo of the main slot (the first one) */
    get mainEcho(): EchoData | undefined {
        return this.echoSet[0] ? getEcho(this.echoSet[0].echo) : undefined;
    }

    /** Hit of a rotation step; an Echo Skill option the main Echo does not have falls back to its first one */
    stepHit(step: RotationStep): Hit | undefined {
        if (step.section === 'end') return undefined;
        if (step.section !== 'echo') return this.data[step.section].hits[step.index];
        const hits = this.mainEcho?.skill.hits ?? [];
        return hits[step.index] ?? hits[0];
    }

    /** Whether the active mode is the one with Echo damage */
    get isEchoMode(): boolean {
        return this.data.modes?.[this.mode] === 'echoes';
    }

    /** Whether Echo damage can happen: the Echo mode is active, or some hit is always Echo damage */
    get usesEcho(): boolean {
        return this.isEchoMode || (['basic', 'skill', 'liberation', 'intro', 'outro', 'forte'] as const)
            .some(section => this.data[section].hits.some(hit => hit.kind === 'echo'));
    }

    /** Whether the base attributes are known, so the attributes can come from the Echos; DEF is not checked, it can really be 0 */
    /** Base HP, ATK and DEF with the ATK of the equipped weapon (the percentages apply over both) */
    get baseStats(): BaseStats {
        const base = this.data.base;
        return { ...base, atk: base.atk + (this.weapon ? getWeapon(this.weapon.id)?.atk ?? 0 : 0) };
    }

    get hasBase(): boolean {
        return this.data.base.hp > 0 && this.data.base.atk > 0;
    }

    /** Steps of the Rotation build: the intro, the chosen hits (or the default ones) and the outro */
    rotationSteps(): RotationStep[] {
        return [...this.sectionSteps('intro'), ...(this.rotationBuild ?? []), ...this.sectionSteps('outro')];
    }

    /** Default hits between the intro and the outro of the active mode */
    defaultRotation(): RotationStep[] {
        return (this.mode > 0 ? this.data.altRotationBuild : undefined) ?? this.data.rotationBuild ?? [];
    }

    /** Steps of the Intro or the Outro, without the hits that only come in some cases (the Intro of a field or of a state, a hit a counter gives) */
    sectionSteps(section: 'intro' | 'outro'): RotationStep[] {
        const special = (key: string) => !!this.data.field?.intro.includes(key) || !!this.data.counters?.some(counter => counter.outro?.hit === key)
            || !!this.data.states?.some(state => state.nextIntro === key) || !!this.data.ignoredHits?.includes(key)
            || (this.data.modeHits?.[key] ?? this.mode) !== this.mode || !!this.data.coordinated?.hits.includes(key);
        return this.data[section].hits.flatMap((_, index): RotationStep[] => special(`${section}:${index}`) ? [] : [{ section, index }]);
    }

    /**
     * What a rotation step is worth: the expected value against a common enemy, mixing the hits without and with a crit by the crit rate.
     * Healing and shield hits are not mitigated and never crit. Steps without valid data (or an Echo Skill without a damage main Echo) count as 0.
     * With `amplification` and `extra` (the buffs active on the hit: amplification, and attributes added to the character's), the hit is
     * calculated again with them. A step that leaves a state is 'none', worth 0
     */
    rotationHit(step: RotationStep, amplification?: Amplification, extra?: Partial<Stats>): { value: number; type: 'damage' | 'heal' | 'shield' | 'none' } {
        if (step.section === 'end') return { value: 0, type: 'none' };
        const hit = this.stepHit(step);
        const stats: Stats = extra ? { ...this } : this;
        for (const [key, value] of Object.entries(extra ?? {}) as [keyof Stats, number][]) stats[key] += value;
        const again = !!amplification || !!extra;
        const results = again ? calculateResults(this.data, stats, this.levels, this.mode, amplification) : this.results;
        const echoResults = again ? calculateEchoResults(this.mainEcho?.skill.hits ?? [], stats, this.data.type, amplification) : this.echoResults;
        const result = step.section !== 'echo' ? results[step.section][step.index]
            : echoResults[step.index] ?? echoResults[0];
        const kind = this.mode > 0 && hit?.altKind ? hit.altKind : hit?.kind;
        const type = kind === 'heal' || kind === 'shield' ? kind : 'damage';
        if (!result) return { value: 0, type };

        let value = result.sum;
        if (type === 'damage') {
            const range = result.commonSum;
            const chance = Math.min(stats.cChance, 100) / 100;
            value = (range.min + range.max) / 2 * (1 - chance) + (range.critMin + range.critMax) / 2 * chance;
        }
        return { value: Number.isFinite(value) ? value : 0, type };
    }

    /**
     * Expected value of an extra damage hit that is not of the character (e.g. of a Sonata): the elemental bonus only when it has the
     * element of the character, no other bonus and no buff; crit as any hit
     */
    extraHit(hit: Hit): number {
        const result = calculateEchoResults([hit], { ...this, echoBonus: 0 }, this.data.type)[0];
        const range = result.commonSum;
        const chance = Math.min(this.cChance, 100) / 100;
        const value = (range.min + range.max) / 2 * (1 - chance) + (range.critMin + range.critMax) / 2 * chance;
        return Number.isFinite(value) ? value : 0;
    }

    clone(): Character {
        const copy = Object.assign(new Character(this.index, this.baseData), this);
        copy.echoSet = this.echoSet.map(slot => slot && structuredClone(slot));
        return copy;
    }
}
