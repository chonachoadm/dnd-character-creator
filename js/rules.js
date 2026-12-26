// Reglas puras: calculan valores derivados a partir de `s` (estado) y `data` (JSON). No tocan el DOM.
import { data } from './data.js';
import { abilityNames, ORIGIN_OPTION_NAMES } from './names.js';
import { TOOL_CATALOGS, getBackgroundFeatValue, getBackgroundSkills, getBackgroundToolId } from './backgrounds.js';

export const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABILITY_MIN = 8;
export const ABILITY_MAX = 20;
export const POINT_BUY_TOTAL = 27;
export const ASI_POINTS = 2;
export const BASE_ABILITY_MAX = 15;
export const SUGGESTION_LIMIT = 10;
const DEFAULT_SUBCLASS_LEVEL = 3;
const ORIGIN_ABILITY_KEYS = { intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const SPECIES_FIXED_SKILLS = { 'half-orc': ['intimidation'] };
const SPECIES_SKILL_CHOICES = ['skillProficiency', 'skillProficiencies', 'keenSenses'];
const HP_PER_LEVEL_BONUS = { tough: 2, dwarf: 1 };
const POINT_BUY_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

export const calculateMod = (score) => Math.floor((score - 10) / 2);
export const formatMod = (mod) => (mod >= 0 ? `+${mod}` : `${mod}`);
export const calculatePb = (level) => Math.floor((level - 1) / 4) + 2;
export const getBaseCost = (score) => POINT_BUY_COST[Math.min(score, BASE_ABILITY_MAX)];
export const getBonusCost = (score) => Math.max(0, score - BASE_ABILITY_MAX);
export const getChoiceOptionId = (value) => (value ?? '').split(':')[0];
export const getChoiceFeatId = (value) => (value ?? '').split(':')[1] ?? '';
export const buildOptionValue = (optionId, picks) => (picks.some(Boolean) ? `${optionId}:${picks.join(',')}` : optionId);

export const getCatalogItems = (catalogId) => data.choiceCatalogs.catalogs?.[catalogId]?.items ?? [];
export const getCatalogItem = (catalogId, itemId) => getCatalogItems(catalogId).find((item) => item.id === itemId);

// ---------- Clase y subclase ----------
export const getClass = (s) => data.classes[s.classId] ?? null;
export const getSubclassConfig = (s) => data.subclasses.classes?.[s.classId] ?? null;
export const getSubclassLevel = (config) => config?.subclassLevel ?? DEFAULT_SUBCLASS_LEVEL;
export const isSubclassAvailable = (s) => {
    const config = getSubclassConfig(s);
    return Boolean(config) && s.level >= getSubclassLevel(config);
};
export const getSelectedSubclass = (s) => getSubclassConfig(s)?.subclasses?.[s.subclassId] ?? null;

export const hasSubclassFeature = (s, featureId) => {
    const subclass = getSelectedSubclass(s);
    return isSubclassAvailable(s) && Boolean(subclass)
        && getSubclassFeatures(subclass).some((feature) => feature.id === featureId && feature.level <= s.level);
};

export const getSubclassFeatures = (subclass) => Object.entries(subclass.features ?? {})
    .flatMap(([featureLevel, features]) => features.map((feature) => ({ ...feature, level: Number(featureLevel), source: subclass.name })));

// Las entradas de tipo "subclass" solo marcan el nivel; sus rasgos están en subclasses.json
export const getClassFeatures = (s) => (data.classFeatures[s.classId]?.classFeatures ?? [])
    .flatMap((entry) => entry.features
        .filter((feature) => feature.type === 'class')
        .map((feature) => ({ ...feature, level: entry.level, source: getClass(s)?.name ?? '' })));

export const getAbilityScoreImprovementPoints = (s) => ASI_POINTS * getClassFeatures(s)
    .filter((feature) => feature.name === 'Ability Score Improvement' && feature.level <= s.level).length;

// Rasgos de la especie: solo cuando todas sus elecciones están completas
export const getSpeciesFeatures = (s) => {
    const species = getSpecies(s);
    if (!species || !(species.choices ?? []).every((choice) => isSpeciesChoiceComplete(s, choice))) return [];
    const speciesFeats = species.feats.map((feat) => {
        const separator = feat.indexOf(':');
        return {
            name: feat.slice(0, separator),
            description: feat.slice(separator + 1).trim(),
            level: 0,
            subtitle: `Especie · ${species.name}`,
        };
    });
    const originFeats = getOriginEntries(s)
        .filter((entry) => entry.source === 'species')
        .map(({ item }) => ({
            name: item.name,
            description: item.description,
            level: 0,
            subtitle: `Dote de origen · ${species.name}`,
        }));
    return [...speciesFeats, ...originFeats];
};

export const getBackgroundFeatures = (s) => {
    const background = getBackground(s);
    if (!background) return [];
    const toolId = getBackgroundToolId(background, s.backgroundChoices);
    const toolName = TOOL_CATALOGS.flatMap(getCatalogItems).find((tool) => tool.id === toolId)?.name ?? 'sin elegir';
    const features = [{
        name: background.name,
        description: `Herramienta: ${toolName}. Equipo: ${background.equipment}.`,
        level: 0,
        subtitle: 'Trasfondo',
    }];
    const feat = getOriginEntries(s).find((entry) => entry.source === 'background')?.item;
    if (feat) {
        const spellList = background.feat?.preset?.spellList;
        features.push({
            name: spellList ? `${feat.name} (${ORIGIN_OPTION_NAMES[spellList]})` : feat.name,
            description: feat.description,
            level: 0,
            subtitle: `Dote de origen · ${background.name}`,
        });
    }
    return features;
};

// Rasgos de clase y subclase desbloqueados o no, ordenados por nivel (a igual nivel, clase antes que subclase)
export const getFeatureList = (s) => {
    const features = getClassFeatures(s);
    const subclass = getSelectedSubclass(s);
    if (isSubclassAvailable(s) && subclass) features.push(...getSubclassFeatures(subclass));
    return features.sort((a, b) => a.level - b.level);
};

// ---------- Habilidades ----------
const mergeSkillSources = (a, b) => (a === 'all' || b === 'all' ? 'all' : [...new Set([...a, ...b])]);

export const getSubclassSkillRule = (s) => {
    const rule = { choose: 0, from: [] };
    const subclass = getSelectedSubclass(s);
    if (!subclass || !isSubclassAvailable(s)) return rule;
    getSubclassFeatures(subclass)
        .filter((feature) => feature.level <= s.level && feature.grants?.skillChoices)
        .forEach(({ grants: { skillChoices } }) => {
            rule.choose += skillChoices.choose;
            rule.from = mergeSkillSources(rule.from, skillChoices.from);
        });
    return rule;
};

export const getSkillRules = (s) => {
    const { choose = 0, from = [] } = getClass(s)?.skillChoices ?? {};
    const subclassRule = getSubclassSkillRule(s);
    const merged = mergeSkillSources(from, subclassRule.from);
    return {
        limit: choose + subclassRule.choose,
        allowed: new Set(merged === 'all' ? Object.keys(data.skills) : merged),
    };
};

export const getGrantedSkillIds = (s) => {
    const species = getSpecies(s);
    const chosen = (species?.choices ?? [])
        .filter((choice) => SPECIES_SKILL_CHOICES.includes(choice.id))
        .flatMap((choice) => getSpeciesChoiceValues(s, choice))
        // Keen Senses usa nombres en inglés ("Insight"); los ids de skills.json empiezan en minúscula
        .map((value) => value && value[0].toLowerCase() + value.slice(1));
    return new Set([
        ...(SPECIES_FIXED_SKILLS[species?.id] ?? []),
        ...chosen,
        ...getOriginPicks(s, 'proficiency'),
        ...getBackgroundSkills(getBackground(s), s.backgroundChoices),
    ].filter((id) => data.skills[id]));
};

// Bonificador de pruebas de Thaumaturge / Magician: suma el modificador de característica (mínimo) a las habilidades indicadas
export const getAbilityCheckBonus = (s, skillId) => getClassChoiceList(s)
    .filter((choice) => isClassChoiceVisible(s, choice) && choice.options)
    .flatMap((choice) => getClassChoiceSlots(s, choice).map((value) => getChoiceOption(choice, getChoiceOptionId(value))))
    .map((option) => option?.grants?.abilityCheckBonus)
    .filter((bonus) => bonus?.skills.includes(skillId))
    .reduce((sum, bonus) => sum + Math.max(calculateMod(s.characteristics[bonus.bonusFrom.toLowerCase()]), bonus.minimum ?? 0), 0);

export const isExpertiseChoice = (choice) => choice.selection === 'skillExpertise'
    || (choice.selection === 'skill' && choice.id === 'expertise');

export const getExpertiseSkills = (s) => new Set(getClassChoiceList(s)
    .filter((choice) => isClassChoiceVisible(s, choice) && isExpertiseChoice(choice))
    .flatMap((choice) => getClassChoiceSlots(s, choice))
    .filter(Boolean));

export const hasClassFeature = (s, name) => getClassFeatures(s).some((feature) => feature.name === name && feature.level <= s.level);

export const getSkillMod = (s, id, expertise) => {
    const skill = data.skills[id];
    const checked = s.skillProficiencies.includes(id);
    // Jack of All Trades suma la mitad del bonificador (redondeada hacia abajo) a las habilidades sin competencia
    const jackBonus = hasClassFeature(s, 'Jack of All Trades') ? Math.floor(calculatePb(s.level) / 2) : 0;
    const bonus = (checked ? calculatePb(s.level) : jackBonus) + (checked && expertise ? calculatePb(s.level) : 0);
    return calculateMod(s.characteristics[skill.ability]) + bonus + getAbilityCheckBonus(s, id);
};

// ---------- Salvaciones y característica ----------
export const getSavingThrowMod = (s, key) => calculateMod(s.characteristics[key])
    + ((getClass(s)?.savingThrows ?? []).includes(key) ? calculatePb(s.level) : 0);

export const getPointsSpent = (s) => Object.values(s.characteristics).reduce((total, value) => total + getBaseCost(value), 0);
export const getBonusSpent = (s) => Object.values(s.characteristics).reduce((total, value) => total + getBonusCost(value), 0);

// ---------- Especie ----------
export const getSpecies = (s) => data.speciesList.find((species) => species.id === s.speciesId) ?? null;

export const getSpeciesChoiceOptions = (choice) => {
    if (choice.options) return choice.options.map((option) => ({ id: option, name: abilityNames[option] ?? option }));
    if (choice.catalog === 'skills') return Object.entries(data.skills).map(([id, skill]) => ({ id, name: skill.name }));
    return getCatalogItems(choice.catalog).map((item) => ({ id: item.id, name: item.name }));
};

// Bonificador de especie por característica: fijo en abilityBonuses y elegido en las elecciones con abilityIncrease
export const getSpeciesAbilityBonuses = (s) => {
    const bonuses = Object.fromEntries(Object.keys(abilityNames).map((key) => [key, 0]));
    const species = getSpecies(s);
    if (!species) return bonuses;
    Object.entries(species.abilityBonuses ?? {}).forEach(([key, amount]) => { bonuses[key] += amount; });
    (species.choices ?? []).filter((choice) => choice.abilityIncrease).forEach((choice) => {
        getSpeciesChoiceValues(s, choice).forEach((key) => { if (key) bonuses[key] += choice.abilityIncrease; });
    });
    return bonuses;
};

// Valores de una elección; descarta los que ya no existen y rellena hasta "choose"
export const getSpeciesChoiceValues = (s, choice) => {
    const optionIds = getSpeciesChoiceOptions(choice).map((option) => option.id);
    const values = s.speciesChoices[choice.id] ?? [];
    return Array.from({ length: choice.choose }, (_, index) => (optionIds.includes(getChoiceOptionId(values[index])) ? values[index] : ''));
};

// Una lista de picks por sub-elección de la dote (Magic Initiate tiene cuatro), leídas del valor "featId:pick1,pick2,..."
export const getOriginFeatPicks = (item, value) => {
    const flat = getChoiceFeatId(value).split(',');
    let offset = 0;
    return (item.choices ?? []).map((subChoice) => {
        const picks = Array.from({ length: subChoice.choose }, (_, i) => flat[offset + i] ?? '');
        offset += subChoice.choose;
        return picks;
    });
};

export const getOriginSubChoicePool = (s, item, subChoice, picksBySub) => {
    if (subChoice.type === 'spellList' || subChoice.type === 'ability') {
        return subChoice.options.map((id) => ({ id, name: ORIGIN_OPTION_NAMES[id] ?? id }));
    }
    if (subChoice.type === 'spell') {
        const listIndex = item.choices.findIndex((choice) => choice.type === 'spellList');
        const listId = picksBySub[listIndex]?.[0];
        return (data.spellcasting.spells ?? [])
            .filter((spell) => spell.level === subChoice.level && spell.classes?.includes(listId))
            .map((spell) => ({ id: spell.id, name: spell.name }));
    }
    if (subChoice.type === 'tool') return getCatalogItems(subChoice.catalog);
    if (subChoice.type === 'proficiency') {
        return [
            ...Object.entries(data.skills).map(([id, skill]) => ({ id, name: skill.name })),
            ...getCatalogItems('artisanTools'),
            ...getCatalogItems('musicalInstruments'),
        ];
    }
    return [];
};

export const isOriginFeatComplete = (s, item, value) => {
    const picksBySub = getOriginFeatPicks(item, value);
    return (item.choices ?? []).every((subChoice, index) => {
        const picks = picksBySub[index];
        const pool = getOriginSubChoicePool(s, item, subChoice, picksBySub);
        return picks.every((pick) => pool.some((entry) => entry.id === pick)) && new Set(picks).size === picks.length;
    });
};

export const isSpeciesChoiceComplete = (s, choice) => getSpeciesChoiceValues(s, choice).every((value) => {
    if (!value) return false;
    const item = getCatalogItem(choice.catalog, getChoiceOptionId(value));
    return item?.choices ? isOriginFeatComplete(s, item, value) : true;
});

// ---------- Trasfondo y dotes de origen ----------
export const getBackground = (s) => data.backgroundList.find((background) => background.id === s.backgroundId) ?? null;

// Dotes de origen elegidas en la especie y la que otorga el trasfondo, con sus picks
const getOriginEntries = (s) => {
    const speciesEntries = (getSpecies(s)?.choices ?? [])
        .filter((choice) => choice.id === 'originFeat')
        .flatMap((choice) => getSpeciesChoiceValues(s, choice).map((value) => ({ value, source: 'species' })));
    const getOriginFeat = (featId) => getCatalogItem('humanOriginFeat', featId);
    const backgroundValue = getBackgroundFeatValue(getBackground(s), s.backgroundChoices, getOriginFeat);
    return [...speciesEntries, { value: backgroundValue, source: 'background' }]
        .map((entry) => ({ ...entry, item: getOriginFeat(getChoiceOptionId(entry.value)) }))
        .filter((entry) => entry.item);
};

export const getOriginItems = (s) => getOriginEntries(s).map((entry) => entry.item);

// Picks de un tipo ("spell", "proficiency") de las dotes de origen elegidas
export const getOriginPicks = (s, type) => getOriginEntries(s)
    .filter((entry) => entry.item.choices)
    .flatMap(({ item, value }) => {
        const picksBySub = getOriginFeatPicks(item, value);
        return item.choices.flatMap((subChoice, subIndex) => (subChoice.type === type ? picksBySub[subIndex] : []));
    })
    .filter(Boolean);

// Habilidad de lanzamiento de cada conjuro concedido por una dote de origen (Magic Initiate)
export const getOriginSpellAbilities = (s) => new Map(getOriginEntries(s)
    .filter((entry) => entry.item.choices)
    .flatMap(({ item, value }) => {
        const picksBySub = getOriginFeatPicks(item, value);
        const abilityIndex = item.choices.findIndex((sub) => sub.type === 'ability');
        const ability = ORIGIN_ABILITY_KEYS[picksBySub[abilityIndex]?.[0]];
        if (!ability) return [];
        return item.choices.flatMap((sub, subIndex) => (sub.type === 'spell' ? picksBySub[subIndex] : []))
            .filter(Boolean)
            .map((spellId) => [spellId, ability]);
    }));

export const getHpPerLevelBonus = (s) => {
    const toughBonus = getOriginItems(s).some((item) => item.id === 'tough') ? HP_PER_LEVEL_BONUS.tough : 0;
    const dwarfBonus = s.speciesId === 'dwarf' ? HP_PER_LEVEL_BONUS.dwarf : 0;
    return toughBonus + dwarfBonus;
};

// ---------- Elecciones de clase ----------
export const getClassChoiceList = (s) => data.classChoices.classes?.[s.classId]?.choices ?? [];
export const isClassChoiceVisible = (s, choice) => choice.featureLevel <= s.level;
export const getClassChoiceSlots = (s, choice) => {
    const saved = s.classChoices[choice.id] ?? [];
    return Array.from({ length: choice.choose }, (_, index) => saved[index] ?? '');
};
// Armas con Weapon Mastery elegidas en las elecciones de clase visibles
export const getMasteredWeaponIds = (s) => new Set(getClassChoiceList(s)
    .filter((choice) => choice.selection === 'weapon' && isClassChoiceVisible(s, choice))
    .flatMap((choice) => getClassChoiceSlots(s, choice))
    .filter(Boolean));
export const getChoiceOption = (choice, optionId) => (choice.options ?? []).find((option) => option.id === optionId);
export const getFeatCandidates = (catalogId, constraints) => getCatalogItems(catalogId)
    .filter((item) => !constraints?.featCategory || item.category === constraints.featCategory);

// Cuántas elecciones pide la opción: feat (1), spells (choose) o cantrips extra (grants.extraCantrips)
export const getOptionPickCount = (option) => {
    if (!option) return 0;
    if (option.selection === 'feat') return 1;
    if (option.selection === 'spells') return option.choose ?? 0;
    return option.grants?.extraCantrips ?? 0;
};

const getClassCantrips = (s) => (data.spellcasting.spells ?? [])
    .filter((spell) => spell.level === 0 && spell.classes?.includes(s.classId));

export const getOptionPickPool = (s, option) => {
    if (option.selection === 'feat') return getFeatCandidates(option.catalog, option.constraints);
    if (option.selection === 'spells') return getCatalogItems(option.catalog);
    return getClassCantrips(s);
};

export const getOptionPicks = (value, count) => {
    const picks = getChoiceFeatId(value).split(',');
    return Array.from({ length: count }, (_, index) => picks[index] ?? '');
};

export const getSkillCandidates = (s, choice) => {
    const allowed = choice.constraints?.allowedSkills;
    return Object.keys(data.skills).filter((id) => {
        if (allowed && !allowed.includes(id)) return false;
        return !choice.constraints?.mustAlreadyBeProficient || s.skillProficiencies.includes(id);
    });
};

export const getChosenInvocationIds = (s) => getClassChoiceList(s)
    .filter((choice) => isClassChoiceVisible(s, choice) && choice.selection === 'invocation')
    .flatMap((choice) => getClassChoiceSlots(s, choice))
    .filter(Boolean);

export const meetsInvocationPrerequisites = (s, item, chosenInvocationIds) => {
    const prerequisites = item.prerequisites ?? {};
    const levelOk = !prerequisites.warlockLevel || s.level >= prerequisites.warlockLevel;
    return levelOk && (prerequisites.invocations ?? []).every((id) => chosenInvocationIds.includes(id));
};

export const isWeaponProficient = (s, weapon) => {
    const weaponProficiencies = getClass(s)?.proficiencies?.weapons ?? [];
    return [weapon.id, weapon.category, weapon.type].some((key) => weaponProficiencies.includes(key));
};

export const isChoiceSlotComplete = (s, choice, value) => {
    if (!value) return false;
    if (choice.selection !== 'choice' && choice.selection !== 'oneOf') return true;
    const option = getChoiceOption(choice, getChoiceOptionId(value));
    return getOptionPicks(value, getOptionPickCount(option)).every(Boolean);
};

const isValidClassChoiceValue = (s, choice, value, previousValues) => {
    if (choice.selection === 'oneOf' || choice.selection === 'choice') {
        const option = getChoiceOption(choice, getChoiceOptionId(value));
        if (!option) return false;
        const count = getOptionPickCount(option);
        if (!count) return !value.includes(':');
        const filled = getOptionPicks(value, count).filter(Boolean);
        const pool = getOptionPickPool(s, option);
        return filled.every((id) => pool.some((item) => item.id === id)) && new Set(filled).size === filled.length;
    }
    if (choice.selection === 'skill' || choice.selection === 'skillExpertise') {
        if (!getSkillCandidates(s, choice).includes(value)) return false;
        return !(choice.constraints?.unique && previousValues.includes(value));
    }
    if (choice.selection === 'weapon') {
        const weapon = data.weaponsById[value];
        if (!weapon?.mastery || !isWeaponProficient(s, weapon)) return false;
        return !(choice.constraints?.unique && previousValues.includes(value));
    }
    if (choice.selection === 'feat') {
        return getFeatCandidates(choice.catalog, choice.constraints).some((item) => item.id === value);
    }
    if (choice.selection === 'metamagic') {
        return Boolean(getCatalogItem(choice.catalog, value)) && !(choice.constraints?.unique && previousValues.includes(value));
    }
    if (choice.selection === 'invocation') {
        const item = getCatalogItem(choice.catalog, value);
        if (!item) return false;
        const repeated = !item.repeatable && previousValues.includes(value);
        return !repeated && meetsInvocationPrerequisites(s, item, getChosenInvocationIds(s));
    }
    return false;
};

// Quita valores inválidos; repite hasta estabilizar porque quitar una invocación puede invalidar otra
export const sanitizeClassChoices = (s) => {
    const visibleChoices = getClassChoiceList(s).filter((choice) => isClassChoiceVisible(s, choice));
    let changed = true;
    while (changed) {
        changed = false;
        const acceptedInvocations = [];
        visibleChoices.forEach((choice) => {
            const slots = getClassChoiceSlots(s, choice);
            slots.forEach((value, index) => {
                const previous = choice.selection === 'invocation' ? acceptedInvocations : slots.slice(0, index);
                if (value && !isValidClassChoiceValue(s, choice, value, previous)) {
                    slots[index] = '';
                    changed = true;
                } else if (value && choice.selection === 'invocation') {
                    acceptedInvocations.push(value);
                }
            });
            s.classChoices[choice.id] = slots;
        });
    }
};

// Dotes desde el nivel 3 van bajo el campo de subclase; el resto va con las elecciones de clase
export const isFeatChoice = (choice) => choice.selection === 'feat' || (choice.options ?? []).some((option) => option.selection === 'feat');
export const isAfterSubclass = (choice) => isFeatChoice(choice) && choice.featureLevel >= 3;

export const getClassChoicesStatus = (s) => {
    const required = getClassChoiceList(s)
        .filter((choice) => isClassChoiceVisible(s, choice))
        .filter((choice) => IMPLEMENTED_CLASS_CHOICE_SELECTIONS.includes(choice.selection));
    const total = required.reduce((sum, choice) => sum + choice.choose, 0);
    const filled = required.reduce((sum, choice) => sum + getClassChoiceSlots(s, choice).filter((value) => isChoiceSlotComplete(s, choice, value)).length, 0);
    return { total, filled };
};

const IMPLEMENTED_CLASS_CHOICE_SELECTIONS = ['oneOf', 'choice', 'skill', 'skillExpertise', 'weapon', 'feat', 'metamagic', 'invocation'];

// ---------- Subclase y niveles de característica: límites ----------
export const getGrantedSpellIds = (s) => new Set([...getOriginPicks(s, 'spell'), ...getClassGrantedSpellIds(s)]);

const getClassGrantedSpellIds = (s) => getClassChoiceList(s)
    .filter((choice) => isClassChoiceVisible(s, choice))
    .flatMap((choice) => getClassChoiceSlots(s, choice).flatMap((value) => {
        const option = getChoiceOption(choice, getChoiceOptionId(value));
        if (!option || !(option.selection === 'spells' || option.grants?.extraCantrips)) return [];
        return getOptionPicks(value, getOptionPickCount(option));
    }))
    .filter(Boolean);

// ---------- Conjuros ----------
// Semilanzadores: nivel máximo del espacio más alto; medio lanzador: tabla del Manual del Jugador 2024 (p. 47); pacto: hasta nivel 5
export const getMaxSpellLevel = (progression, level) => {
    if (progression.spellLevelRule === 'halfCaster') return Math.min(5, Math.floor((level + 3) / 4));
    if (progression.spellLevelRule === 'pactMagic') return Math.min(5, Math.ceil(level / 2));
    return Math.min(9, Math.ceil(level / 2));
};

export const getSpellLimits = (s) => {
    const progression = data.spellProgression.classes?.[s.classId];
    const row = progression?.levels.find((entry) => entry.level === s.level);
    return progression && row
        ? { ...row, limitKind: progression.limitKind, maxSpellLevel: getMaxSpellLevel(progression, s.level) }
        : null;
};

export const getClassSpells = (s) => Object.values(data.spellsById)
    .filter((spell) => spell.classes?.includes(s.classId));

export const getPreparedSpellCounts = (s) => {
    const chosen = s.spells.map((id) => data.spellsById[id]);
    const cantrips = chosen.filter((spell) => spell.level === 0).length;
    return { cantrips, leveled: chosen.length - cantrips };
};

export const canAddSpell = (s, spell, limits, counts) => {
    if (s.spells.includes(spell.id) || getGrantedSpellIds(s).has(spell.id)) return false;
    if (spell.level === 0) return counts.cantrips < limits.cantrips;
    return spell.level <= limits.maxSpellLevel && counts.leveled < limits.limit;
};

// Al bajar de nivel se quitan los conjuros que superan el nuevo límite, conservando el orden
export const pruneSpells = (s) => {
    const limits = getSpellLimits(s);
    const granted = getGrantedSpellIds(s);
    const counts = { cantrips: 0, leveled: 0 };
    s.spells = s.spells.filter((id) => {
        const spell = data.spellsById[id];
        if (!spell || !limits || granted.has(id) || !spell.classes?.includes(s.classId)) return false;
        if (spell.level === 0) {
            if (counts.cantrips >= limits.cantrips) return false;
            counts.cantrips += 1;
            return true;
        }
        if (spell.level > limits.maxSpellLevel || counts.leveled >= limits.limit) return false;
        counts.leveled += 1;HP
        return true;
    });
};

// ---------- Inventario, ataques, CA y PG ----------
// Armas concedidas por rasgos de subclase (no se guardan ni se pueden añadir a mano)
export const getGrantedWeapons = (s) => {
    const subclass = getSelectedSubclass(s);
    if (!subclass || !isSubclassAvailable(s)) return [];
    return getSubclassFeatures(subclass)
        .filter((feature) => feature.grantsWeapon && feature.level <= s.level)
        .map((feature) => feature.grantsWeapon);
};

// Armas que aparecen en el inventario (las concedidas, como las Hojas Psíquicas, no son objetos)
export const getInventoryWeapons = (s) => s.inventory.map((id) => data.weaponsById[id]).filter(Boolean);

// Con Finesse se usa la característica principal de la clase si es Fuerza o Destreza (si son dos, la de mayor modificador)
const getWeaponAttackKey = (s, weapon) => {
    const defaultKey = weapon.attackAbility.default.toLowerCase();
    if (!weapon.properties?.includes('finesse')) return defaultKey;
    const finesseKeys = (getClass(s)?.primaryAbility ?? []).filter((key) => key === 'str' || key === 'dex');
    if (!finesseKeys.length) return defaultKey;
    return finesseKeys.reduce((best, key) => (calculateMod(s.characteristics[key]) > calculateMod(s.characteristics[best]) ? key : best));
};

export const getWeaponRolls = (s, weapon) => {
    const attackKey = getWeaponAttackKey(s, weapon);

    const damageKey = weapon.damageAbility === 'sameAsAttackAbility' ? attackKey : weapon.damageAbility.toLowerCase();
    const attackBonus = isWeaponProficient(s, weapon) ? calculatePb(s.level) : 0;
    return {
        attackMod: calculateMod(s.characteristics[attackKey]) + attackBonus,
        damageMod: calculateMod(s.characteristics[damageKey]),
    };
};

export const getSpellcastingMod = (s, ability = getClass(s)?.spellcastingAbility) =>
    (ability ? calculateMod(s.characteristics[ability]) : 0);

// Usa el dado del tramo de nivel más alto alcanzado por el personaje
export const getSpellDamageDice = (s, damage) => damage.scaling
    ?.filter((entry) => s.level >= entry.characterLevel)
    .at(-1)?.dice ?? damage.dice;

export const getAttackRows = (s) => {
    // Aliento de dragón (Dragonborn): reemplaza un ataque, usa CD de Constitución y dado por tramo de nivel
    const breathRows = [];
    if (s.speciesId === 'dragonborn') {
        const ancestry = getSpecies(s)?.choices?.find((choice) => choice.id === 'draconicAncestry');
        const [lineage = ''] = ancestry ? getSpeciesChoiceValues(s, ancestry) : [];
        const damageType = lineage.match(/\((.+)\)/)?.[1]?.toLowerCase() ?? '';
        const diceCount = s.level >= 17 ? 4 : s.level >= 11 ? 3 : s.level >= 5 ? 2 : 1;
        const breathDc = 8 + calculateMod(s.characteristics.con) + calculatePb(s.level);
        breathRows.push({
            name: 'Aliento de dragón',
            type: 'Rasgo (Dragonborn)',
            attack: `CD ${breathDc} (salv. Des)`,
            damage: `${diceCount}d10`,
            damageType,
        });
    }

    // El golpe sin armas tiene su propia fila al final, aunque también esté en el inventario
    const weaponRows = [...getGrantedWeapons(s), ...getInventoryWeapons(s)]
        .filter((weapon) => weapon.id !== 'unarmed-strike')
        .map((weapon) => {
            const { attackMod, damageMod } = getWeaponRolls(s, weapon);
            return {
                name: weapon.name,
                type: `Arma (${weapon.category})`,
                attack: formatMod(attackMod),
                damage: `${weapon.damage.dice} ${formatMod(damageMod)}`,
                damageType: weapon.damage.type,
            };
        });

    // Los conjuros concedidos por elecciones de clase también cuentan como ataques
    const attackSpellIds = [...new Set([...s.spells, ...getGrantedSpellIds(s)])];
    const spellRows = attackSpellIds
        .map((id) => data.spellsById[id])
        .filter((spell) => spell?.damage)
        .map((spell) => {
            const { attack, damage, damageType } = getSpellAttackInfo(s, spell);
            return {
                name: spell.name,
                type: `Conjuro (${spell.level === 0 ? 'truco' : `nivel ${spell.level}`})`,
                attack,
                damage,
                damageType,
            };
        });

    // Golpe sin armas: siempre disponible, usa Fuerza y el bonificador de competencia
    const unarmed = data.weaponsById['unarmed-strike'];
    const strMod = calculateMod(s.characteristics.str);
    // Tavern Brawler: el golpe sin armas hace 1d4
    const unarmedDice = getTakenFeatIds(s).has('tavern-brawler') ? '1d4' : unarmed?.damage.dice;
    const unarmedRows = unarmed ? [{
        name: unarmed.name,
        type: 'Sin armas',
        attack: formatMod(strMod + calculatePb(s.level)),
        damage: `${unarmedDice} ${formatMod(strMod)}`,
        damageType: unarmed.damage.type,
    }] : [];

    const mainRows = isMainSpellcaster(s) ? [...spellRows, ...weaponRows] : [...weaponRows, ...spellRows];
    return [...breathRows, ...mainRows, ...unarmedRows];
};

// Lanzadores completos y de pacto; paladín y explorador (medios) priorizan las armas
const isMainSpellcaster = (s) => {
    const progression = data.spellProgression.classes?.[s.classId];
    return Boolean(progression) && progression.spellLevelRule !== 'halfCaster';
};

// Acciones adicionales: rasgos de clase, subclase y especie por nivel, conjuros y ataque con arma secundaria
export const getBonusActions = (s) => {
    const subclassActive = Boolean(s.subclassId) && isSubclassAvailable(s);
    const featureActions = data.bonusActions.actions
        .filter((action) => action.level <= s.level)
        .filter((action) => (action.classId ? action.classId === s.classId : true))
        .filter((action) => (action.subclassId ? subclassActive && action.subclassId === s.subclassId : true))
        .filter((action) => (action.speciesId ? action.speciesId === s.speciesId : true))
        .map(({ name, description }) => ({ name, description }));

    const spellActions = [...new Set([...s.spells, ...getGrantedSpellIds(s)])]
        .map((id) => data.spellsById[id])
        .filter((spell) => spell?.castingTime?.startsWith('Bonus Action'))
        .map((spell) => ({ name: `Conjuro: ${spell.name}`, description: 'Lanzar este conjuro como acción adicional.' }));

    // Con dos armas cuerpo a cuerpo ligeras se puede atacar con la mano secundaria
    const lightMeleeCount = s.inventory
        .map((id) => data.weaponsById[id])
        .filter((weapon) => weapon?.properties?.includes('light') && weapon.category?.toLowerCase().includes('melee'))
        .length;
    const offHandActions = lightMeleeCount >= 2
        ? [{ name: 'Ataque con arma secundaria', description: 'Tras atacar con un arma ligera, podés atacar con otra arma ligera en la otra mano (sin sumar el modificador de característica al daño).' }]
        : [];

    return [...featureActions, ...spellActions, ...offHandActions];
};

// Bonificador de ataque y daño de un conjuro; null si el conjuro no causa daño
export const getSpellAttackInfo = (s, spell) => {
    const { damage } = spell ?? {};
    if (!damage) return null;

    // Los conjuros de dotes de origen usan la habilidad elegida en la dote
    const originAbility = getOriginSpellAbilities(s).get(spell.id);
    const spellMod = originAbility ? getSpellcastingMod(s, originAbility) : getSpellcastingMod(s);
    const spellAttackBonus = calculatePb(s.level) + spellMod;
    const castingModifier = damage.castingModifier;
    const dice = getSpellDamageDice(s, damage);
    const modifierText = damage.addsAbilityModifier ? ` ${formatMod(spellMod)}` : '';

    // En tiradas de salvación, la habilidad del objetivo se muestra junto a la CD
    const attack = castingModifier.type === 'save'
        ? `CD ${8 + spellAttackBonus}${castingModifier.ability ? ` (${abilityNames[castingModifier.ability]})` : ''}`
        : formatMod(spellAttackBonus);

    return { attack, damage: `${dice}${modifierText}`, damageType: damage.type };
};

// Ids de dotes elegidas en elecciones de clase (estilos de combate, dotes generales) y en dotes de origen
export const getTakenFeatIds = (s) => new Set([
    ...getOriginItems(s).map((item) => item.id),
    ...getClassChoiceList(s).filter((choice) => isClassChoiceVisible(s, choice)).flatMap((choice) => getClassChoiceSlots(s, choice).map((value) => {
        if (choice.selection === 'feat') return value;
        const option = getChoiceOption(choice, getChoiceOptionId(value));
        return option?.selection === 'feat' ? getOptionPicks(value, 1)[0] : '';
    })),
].filter(Boolean));

export const getArmorClass = (s) => {
    const dex = calculateMod(s.characteristics.dex);
    const armor = data.armorById[s.armorId];
    const shieldBonus = s.shieldEquipped ? data.armorData.shield.bonus : 0;
    if (armor) {
        const dexBonus = armor.dexCap === null ? dex : Math.min(dex, armor.dexCap);
        // Defensa: +1 CA mientras se usa armadura
        const defenseBonus = getTakenFeatIds(s).has('defense') ? 1 : 0;
        return armor.baseAC + dexBonus + shieldBonus + defenseBonus;
    }
    const unarmored = data.armorData.unarmoredDefense[s.classId];
    const unarmoredApplies = unarmored && !(unarmored.noShield && s.shieldEquipped);
    const bonus = unarmoredApplies ? calculateMod(s.characteristics[unarmored.ability]) : 0;
    // Resiliencia dracónica: CA base 13 sin armadura
    const baseAC = hasSubclassFeature(s, 'draconicResilience') ? 13 : 10;
    return baseAC + dex + bonus + shieldBonus;
};

// Dados de golpe medios: nivel 1 = dado máximo; después (dado / 2 + 1 + CON + bonos) por nivel
export const getAverageHp = (s) => {
    const hitDie = getClass(s)?.hitDice;
    if (!hitDie) return null;
    const con = calculateMod(s.characteristics.con);
    const bonus = getHpPerLevelBonus(s);
    const averagePerLevel = Math.floor(hitDie / 2) + 1 + con + bonus;
    // Resiliencia dracónica: +1 PV por cada nivel de hechicero
    const draconicBonus = hasSubclassFeature(s, 'draconicResilience') ? s.level : 0;
    return hitDie + con + bonus + (s.level - 1) * averagePerLevel + draconicBonus;
};

// Velocidad extra de Movimiento sin armadura del monje según su nivel
const UNARMORED_MOVEMENT_BONUS = [[18, 30], [14, 25], [10, 20], [6, 15], [2, 10]];
const FAST_MOVEMENT_BONUS = 10;

export const getSpeed = (s) => {
    const baseSpeed = getSpecies(s)?.speed?.walk;
    if (!baseSpeed) return null;
    const armor = data.armorById[s.armorId];
    const unarmoredMovement = hasClassFeature(s, 'Unarmored Movement') && !armor && !s.shieldEquipped
        ? UNARMORED_MOVEMENT_BONUS.find(([minLevel]) => s.level >= minLevel)?.[1] ?? 0
        : 0;
    const fastMovement = hasClassFeature(s, 'Fast Movement') && armor?.category !== 'heavy' ? FAST_MOVEMENT_BONUS : 0;
    return baseSpeed + unarmoredMovement + fastMovement;
};
