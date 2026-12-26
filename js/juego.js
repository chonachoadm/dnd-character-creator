// Modo juego: lee el personaje guardado por Modo creación y muestra valores derivados (sin modificarlo)
import { loadData, data } from './data.js';
import {
    ABILITY_KEYS,
    calculateMod,
    calculatePb,
    formatMod,
    getArmorClass,
    getAttackRows,
    getBonusActions,
    getInventoryWeapons,
    getMasteredWeaponIds,
    getAverageHp,
    getBackground,
    getBackgroundFeatures,
    getCatalogItem,
    getChoiceOption,
    getChoiceOptionId,
    getClass,
    getClassChoiceList,
    getClassChoiceSlots,
    getExpertiseSkills,
    getFeatureList,
    getGrantedSpellIds,
    getSavingThrowMod,
    getSelectedSubclass,
    getSkillMod,
    getSpecies,
    getSpeciesAbilityBonuses,
    getSpeciesFeatures,
    getGrantedSkillIds,
    getSpeed,
    getTakenFeatIds,
    isClassChoiceVisible,
    isExpertiseChoice,
    isSubclassAvailable,
} from './rules.js';
import { addBackgroundBonus, getBackgroundAbilityBonuses } from './backgrounds.js';
import { abilityNames } from './names.js';
import { el, createStatBox, applyClassBorderColor } from './ui.js';

const STORAGE_KEY = 'dnd-character';
const $ = (id) => document.getElementById(id);

const elements = {
    noCharacter: $('no-character'),
    view: $('character-view'),
    name: $('char-name'),
    className: $('char-class'),
    subclass: $('char-subclass'),
    species: $('char-species'),
    mainStats: $('main-stats'),
    principalAbilities: $('principal-abilities'),
    principalSaves: $('principal-saves'),
    skillsList: $('skills-list'),
    featuresList: $('features-list'),
    classChoicesList: $('class-choices-list'),
    spellList: $('spell-list'),
    spellsNavItem: $('spells-nav-item'),
    spellsPane: $('tab-conjuros'),
    armorStatus: $('armor-status'),
    inventoryList: $('inventory-list'),
    attackList: $('attack-list'),
    bonusActionList: $('bonus-actions-list'),
};

const readCharacter = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
};

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const stringArray = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);

// Normaliza el personaje guardado al estado que esperan las reglas, descartando ids que ya no existen
const buildState = (saved) => {
    const savedCharacteristics = isObject(saved.characteristics) ? saved.characteristics : {};
    const s = {
        classId: typeof saved.classId === 'string' ? saved.classId : '0',
        subclassId: typeof saved.subclassId === 'string' ? saved.subclassId : '',
        speciesId: typeof saved.speciesId === 'string' ? saved.speciesId : '',
        speciesChoices: isObject(saved.speciesChoices)
            ? Object.fromEntries(Object.entries(saved.speciesChoices).map(([id, values]) => [id, stringArray(values)]))
            : {},
        backgroundId: typeof saved.backgroundId === 'string' ? saved.backgroundId : '',
        backgroundChoices: isObject(saved.backgroundChoices)
            ? Object.fromEntries(Object.entries(saved.backgroundChoices).map(([id, values]) => [id, stringArray(values)]))
            : {},
        level: Number.isInteger(saved.level) ? Math.max(1, saved.level) : 1,
        rolledHp: Number.isInteger(saved.rolledHp) && saved.rolledHp >= 1 ? saved.rolledHp : null,
        characteristics: Object.fromEntries(ABILITY_KEYS.map((key) => {
            const value = savedCharacteristics[key];
            return [key, Number.isInteger(value) ? value : 8];
        })),
        skillProficiencies: stringArray(saved.skillProficiencies),
        classChoices: isObject(saved.classChoices)
            ? Object.fromEntries(Object.entries(saved.classChoices).map(([id, values]) => [id, stringArray(values)]))
            : {},
        inventory: stringArray(saved.inventory).filter((id) => data.weaponsById[id]),
        armorId: typeof saved.armorId === 'string' && data.armorById[saved.armorId] ? saved.armorId : '',
        shieldEquipped: saved.shieldEquipped === true,
        spells: stringArray(saved.spells).filter((id) => data.spellsById[id]),
    };
    // Las reglas leen las habilidades otorgadas (especie, dotes, trasfondo) desde skillProficiencies
    s.skillProficiencies = [...new Set([...s.skillProficiencies, ...getGrantedSkillIds(s)])];
    // Las características guardadas son base; los bonificadores de especie y trasfondo se suman una vez aquí
    const speciesBonuses = getSpeciesAbilityBonuses(s);
    const backgroundBonuses = getBackgroundAbilityBonuses(getBackground(s), s.backgroundChoices);
    ABILITY_KEYS.forEach((key) => {
        s.characteristics[key] = addBackgroundBonus(s.characteristics[key] + speciesBonuses[key], backgroundBonuses[key]);
    });
    return s;
};

const renderPrincipal = (s, name) => {
    const cls = getClass(s);
    const subclass = getSelectedSubclass(s);
    const species = getSpecies(s);
    const speed = getSpeed(s);
    const hp = s.rolledHp ?? getAverageHp(s);

    elements.name.textContent = name || 'Sin nombre';
    elements.className.textContent = cls ? `${cls.name} - Nivel ${s.level}` : 'Sin clase';

    const subclassName = subclass && isSubclassAvailable(s) ? subclass.name : '';
    elements.subclass.textContent = subclassName;
    elements.subclass.hidden = !subclassName;

    elements.species.textContent = species?.name ?? '';
    elements.species.hidden = !species;

    const initiative = calculateMod(s.characteristics.dex) + (getTakenFeatIds(s).has('alert') ? calculatePb(s.level) : 0);
    elements.mainStats.replaceChildren(
        createStatBox(formatMod(initiative), 'Initiative', { valueClass: 'fs-5', bordered: false }),
        createStatBox(formatMod(calculatePb(s.level)), 'Proficiency Bonus', { valueClass: 'fs-5', proficient: true, bordered: false }),
        createStatBox(speed === null ? '—' : `${speed} ft.`, 'Speed', { valueClass: 'fs-5', bordered: false }),
        createStatBox(getArmorClass(s), 'Armor Class', { valueClass: 'fs-5', accent: 'info' }),
        createStatBox(hp ?? '—', 'Hit Points', { valueClass: 'fs-5', accent: 'danger' }),
    );
};

const renderAbilities = (s) => {
    elements.principalAbilities.replaceChildren(...ABILITY_KEYS.map((key) => {
        const col = el('div', 'col');
        col.append(createStatBox(
            formatMod(calculateMod(s.characteristics[key])),
            `${abilityNames[key]} · ${s.characteristics[key]}`,
            { valueClass: 'fs-3', fill: true },
        ));
        return col;
    }));
    const classSaves = getClass(s)?.savingThrows ?? [];
    elements.principalSaves.replaceChildren(...ABILITY_KEYS.map((key) => {
        const col = el('div', 'col');
        col.append(createStatBox(
            formatMod(getSavingThrowMod(s, key)),
            abilityNames[key],
            { valueClass: 'fs-3', proficient: classSaves.includes(key), fill: true },
        ));
        return col;
    }));
};

const renderSkills = (s) => {
    const expertise = getExpertiseSkills(s);
    elements.skillsList.replaceChildren(...Object.entries(data.skills).map(([id, skill]) => {
        const item = el('li', 'col');
        const isProficient = s.skillProficiencies.includes(id);
        const label = `${skill.name}${expertise.has(id) ? ' (expertise)' : ''}`;
        const row = el('div', `d-flex align-items-center justify-content-between border rounded-2 px-3 py-2 ${isProficient ? 'border-warning text-warning fw-semibold' : ''}`);
        row.append(el('span', '', label), el('span', '', formatMod(getSkillMod(s, id, expertise.has(id)))));
        item.append(row);
        return item;
    }));
};

const createFeatureCard = (feature) => {
    const card = el('article', 'mb-3');
    card.append(
        el('h3', 'h5 mb-1', feature.name),
        el('h4', 'h6 text-secondary mb-2', feature.subtitle ?? `Nivel ${feature.level} · ${feature.source}`),
        el('p', 'small', feature.description),
    );
    return card;
};

// Nombre legible de un id de elección: busca en el catálogo, conjuros, armas y habilidades
const getItemName = (catalogId, id) => getCatalogItem(catalogId, id)?.name
    ?? data.spellsById[id]?.name
    ?? data.weaponsById[id]?.name
    ?? data.skills[id]?.name
    ?? id;

// Expertise y Weapon Mastery ya se ven en Habilidades e Inventario
const getChoiceCards = (s) => getClassChoiceList(s)
    .filter((choice) => isClassChoiceVisible(s, choice) && choice.selection !== 'weapon' && !isExpertiseChoice(choice))
    .flatMap((choice) => getClassChoiceSlots(s, choice)
        .filter(Boolean)
        .map((value) => {
            // Las elecciones sin opciones guardan directamente el id del elemento
            const option = choice.options ? getChoiceOption(choice, getChoiceOptionId(value)) : null;
            const catalogId = option?.catalog ?? choice.catalog;
            const pickIds = choice.options
                ? (value.split(':')[1] ?? '').split(',').filter(Boolean)
                : [value];
            const picks = pickIds.map((id) => getItemName(catalogId, id));
            const title = option?.name ?? choice.name;
            const feature = {
                name: title,
                description: picks.length ? picks.join(', ') : '',
                level: choice.featureLevel,
                source: getClass(s)?.name ?? '',
            };
            return createFeatureCard(feature);
        }));

const renderFeatures = (s) => {
    const originFeatures = [...getSpeciesFeatures(s), ...getBackgroundFeatures(s)];
    const classFeatures = getFeatureList(s).filter((feature) => feature.level <= s.level);
    elements.featuresList.replaceChildren(...[...originFeatures, ...classFeatures].map(createFeatureCard));
    elements.classChoicesList.replaceChildren(...getChoiceCards(s));
};

// La concentración tiene columna propia, así que se quita del texto de duración
const getDurationText = ({ text, concentration }) => (concentration
    ? text.replace(/^Concentration, up to/, 'Up to')
    : text);

// Cada conjuro ocupa dos filas: sus datos y, debajo, la descripción a todo el ancho
const createSpellRows = (spell) => {
    const row = el('tr');
    row.append(...[
        spell.name,
        spell.level === 0 ? 'Truco' : `Nivel ${spell.level}`,
        spell.range.text,
        getDurationText(spell.duration),
        spell.duration.concentration ? 'Sí' : 'No',
    ].map((text, index) => el('td', `border-bottom-0 ${index === 0 ? 'fw-bold' : ''}`, text)));

    const description = el('td', 'small text-body-secondary pt-0', spell.description);
    description.colSpan = 5;
    const descriptionRow = el('tr');
    descriptionRow.append(description);
    return [row, descriptionRow];
};

const renderSpells = (s) => {
    const spells = [...s.spells, ...getGrantedSpellIds(s)]
        .map((id) => data.spellsById[id])
        .filter(Boolean);
    // Sin conjuros elegidos ni concedidos, la pestaña no se muestra
    const hasSpells = spells.length > 0;
    elements.spellsNavItem.hidden = !hasSpells;
    elements.spellsPane.hidden = !hasSpells;
    elements.spellList.replaceChildren(...spells.flatMap(createSpellRows));
};

const renderInventory = (s) => {
    const masteredIds = getMasteredWeaponIds(s);
    const armor = data.armorById[s.armorId];
    const shieldText = s.shieldEquipped ? ', escudo equipado' : '';
    elements.armorStatus.textContent = `Armadura: ${armor ? armor.name : 'Ninguna'}${shieldText}`;
    elements.inventoryList.replaceChildren(...getInventoryWeapons(s).map((weapon) => {
        const row = el('tr');
        const mastery = masteredIds.has(weapon.id) && weapon.mastery ? weapon.mastery : '-';
        row.append(el('td', '', weapon.name), el('td', '', weapon.category), el('td', '', mastery));
        return row;
    }));
};

const renderAttacks = (s) => {
    elements.attackList.replaceChildren(...getAttackRows(s).map((attack) => {
        const row = el('tr');
        const damage = [attack.damage, attack.damageType].filter(Boolean).join(' ');
        row.append(el('td', '', attack.name), el('td', '', attack.type), el('td', '', attack.attack), el('td', '', damage));
        return row;
    }));
};

const renderBonusActions = (s) => {
    const actions = getBonusActions(s);
    elements.bonusActionList.replaceChildren(...actions.map((action) => {
        const item = el('li', 'mb-2');
        item.append(el('strong', '', action.name), ` — ${action.description}`);
        return item;
    }));
};

let dataReady = false;

const refresh = () => {
    if (!dataReady) return;
    const saved = readCharacter();
    elements.noCharacter.classList.toggle('d-none', Boolean(saved));
    elements.view.hidden = !saved;
    if (!saved) return;

    const s = buildState(saved);
    applyClassBorderColor(s.classId);
    renderPrincipal(s, typeof saved.name === 'string' ? saved.name : '');
    renderAbilities(s);
    renderSkills(s);
    renderFeatures(s);
    renderSpells(s);
    renderInventory(s);
    renderAttacks(s);
    renderBonusActions(s);
};

const start = async () => {
    try {
        await loadData();
    } catch (error) {
        elements.noCharacter.textContent = `No se pudieron cargar los datos: ${error.message}`;
        elements.noCharacter.classList.remove('d-none');
        elements.view.hidden = true;
        return;
    }
    dataReady = true;
    refresh();
};

// Actualiza al cambiar el personaje en otra pestaña o al volver a esta página desde el historial
window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) refresh();
});
window.addEventListener('pageshow', refresh);

start();
