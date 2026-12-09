import { Levels } from "../../core/damage-engine";
import { RotationStep } from "../../data/character-data.model";
import { EchoSlot } from "../../data/echos/echo-data.model";
import { WeaponSlot } from "../../data/weapons/weapon-data.model";
import { Character } from "./character.model";

export class CharacterSave {
    index: number;
    icon: string;
    name: string;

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
    healingBonus: number = 0;
    echoBonus: number = 0;
    energyRegen: number = 100;
    mode: number = 0;
    rotationBuild: RotationStep[] | null = null;
    levels?: Levels;
    chain?: number;
    echoSet?: (EchoSlot | null)[];
    weapon?: WeaponSlot | null;
    favorite?: boolean;

    constructor(char: Character) {
        this.index = char.index;
        // The field is named icon, but holds the character id (the Rovers share one icon)
        this.icon = char.data.id;
        this.name = char.name;
        this.dmg = char.dmg;
        this.hp = char.hp;
        this.def = char.def;
        this.cChance = char.cChance;
        this.cDmg = char.cDmg;
        this.elementalBonus = char.elementalBonus;
        this.basicBonus = char.basicBonus;
        this.heavyBonus = char.heavyBonus;
        this.skillBonus = char.skillBonus;
        this.liberationBonus = char.liberationBonus;
        this.healingBonus = char.healingBonus;
        this.echoBonus = char.echoBonus;
        this.energyRegen = char.energyRegen;
        this.mode = char.mode;
        this.rotationBuild = char.rotationBuild;
        this.levels = { ...char.levels };
        this.chain = char.chain;
        this.echoSet = char.echoSet.map(slot => slot && structuredClone(slot));
        this.weapon = char.weapon && { ...char.weapon };
        this.favorite = char.favorite;
    }
}