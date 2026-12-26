import { applyClassBorderColor, createStatBox, createInfoIcon } from './ui.js';
import {
    TOOL_CATALOGS,
    addBackgroundBonus,
    getBackgroundAbilityBonuses,
    getBackgroundAbilityPool,
    getBackgroundAsiMode,
    getBackgroundFeatValue,
    getBackgroundSkills,
    getBackgroundToolId,
} from './backgrounds.js';

// Valores iniciales
let level = 1;
let pb = 2;

const abilityNames = {
    str: 'Fuerza',
    dex: 'Destreza',
    con: 'Constitución',
    int: 'Inteligencia',
    wis: 'Sabiduría',
    cha: 'Carisma',
};

const characteristics = {
    str: 8,
    dex: 8,
    con: 8,
    int: 8,
    wis: 8,
    cha: 8,
}

const calculateMod = (score) => Math.floor((score - 10) / 2);
const formatMod = (mod) => mod >= 0 ? `+${mod}` : mod;

// Valores iniciales

// Cajas de estadísticas: iniciativa, PB, velocidad, CA y HP (se redibujan en renderStatBoxes)
const initContainer = document.getElementById('init-container');
const speedContainer = document.getElementById('speed-container');
const acContainer = document.getElementById('ac-container');
const hpContainer = document.getElementById('hp-container');
const hpRolledInput = document.getElementById('hp-rolled-input');
// PV tirados por el jugador; null usa el promedio calculado
let rolledHp = null;
const armorSelect = document.getElementById('armor-select');
const shieldToggle = document.getElementById('shield-toggle');
let armorData = { armor: [], shield: { bonus: 0 }, unarmoredDefense: {} };
let armorById = {};
let armorId = '';
let shieldEquipped = false;

// Manejo de niveles
const levelUp = document.getElementById('level-up');
const levelDown = document.getElementById('level-down');
const levelPrint = document.createElement('p');
levelPrint.classList.add('m-0');
levelPrint.textContent = level;
levelDown.after(levelPrint);

const updateLevelControls = () => {
    levelDown.disabled = level <= 1;
};
updateLevelControls();

const pbContainer = document.getElementById('pb-container');


const calculatePb = (currentLevel) => Math.floor((currentLevel - 1) / 4) + 2;

// Quita los puntos de mejora asignados que ya no están disponibles (por ejemplo, al bajar de nivel)
const pruneAbilityBonus = () => {
    // En modo roleado no hay presupuesto de puntos, así que no se recortan valores
    if (abilityMode !== 'pointBuy') return;
    const bonusPoints = getAbilityScoreImprovementPoints();
    while (getBonusSpent() > bonusPoints) {
        const [key] = Object.entries(characteristics).reduce((highest, entry) => (entry[1] > highest[1] ? entry : highest));
        characteristics[key] -= 1;
    }
};

const setLevel = (newLevel) => {
    level = newLevel;
    levelPrint.textContent = level;
    updateLevelControls();
    pruneAbilityBonus();

    // Manejo del Proficiency Bonus (PB)
    pb = calculatePb(level);
    updateSavingThrows();
    updateSkills();
    updateSubclassControls();
    renderFeatures();
    renderClassChoices();
    prunePreparedSpells();
    renderSpells();

    updateCharList();
};

levelUp.addEventListener('click', () => setLevel(level + 1));

levelDown.addEventListener('click', () => {
    if (level <= 1) return;
    setLevel(level - 1);
});
// Manejo de niveles


// Manejo de caracteristicas
// 'pointBuy' usa el selector con presupuesto; 'rolled' permite escribir cualquier número
let abilityMode = 'pointBuy';
const characteristicMods = Object.fromEntries(
    Object.entries(characteristics).map(([key, value]) => [key, calculateMod(value)])
);

// Point buy: 27 puntos base con valores entre 8 y 15. Cada mejora de característica suma puntos de mejora (ver getAbilityScoreImprovementPoints) que solo sirven para subir valores por encima de 15, hasta 20
const POINT_BUY_TOTAL = 27;
const ASI_POINTS = 2;
const ABILITY_MIN = 8;
const BASE_ABILITY_MAX = 15;
const ABILITY_MAX = 20;
const pointBuyCost = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const getBaseCost = (score) => pointBuyCost[Math.min(score, BASE_ABILITY_MAX)];
const getBonusCost = (score) => Math.max(0, score - BASE_ABILITY_MAX);

const charList = document.getElementById('char-list');
const pointsRemainingPrint = document.createElement('p');
pointsRemainingPrint.classList.add('m-0', 'mb-2');
charList.before(pointsRemainingPrint);

const charControls = {};
Object.keys(characteristics).forEach((key) => {
    const col = document.createElement('div');
    col.classList.add('col-6', 'col-md-4', 'col-xl-2');

    const card = document.createElement('div');
    card.classList.add('card', 'h-100');

    const cardBody = document.createElement('div');
    cardBody.classList.add('card-body');

    const title = document.createElement('h5');
    title.classList.add('card-title');
    title.textContent = abilityNames[key];

    const valueSelect = document.createElement('select');
    valueSelect.classList.add('form-select', 'form-select-sm', 'mb-2');
    valueSelect.setAttribute('aria-label', abilityNames[key]);
    for (let score = ABILITY_MIN; score <= ABILITY_MAX; score += 1) {
        const option = document.createElement('option');
        option.value = score;
        option.textContent = `${score} (${formatMod(calculateMod(score))})`;
        valueSelect.append(option);
    }
    valueSelect.addEventListener('change', () => {
        characteristics[key] = Number(valueSelect.value);
        updateCharList();
    });

    const valueInput = document.createElement('input');
    valueInput.type = 'number';
    valueInput.step = '1';
    valueInput.classList.add('form-control', 'form-control-sm', 'mb-2', 'd-none');
    valueInput.setAttribute('aria-label', abilityNames[key]);
    valueInput.addEventListener('input', () => {
        const value = valueInput.valueAsNumber;
        if (!Number.isInteger(value)) return;
        characteristics[key] = value;
        updateCharList();
    });

    const modParagraph = document.createElement('p');
    modParagraph.classList.add('m-0', 'fs-2', 'fw-bold', 'text-center');

    const bonusParagraph = document.createElement('p');
    bonusParagraph.classList.add('m-0', 'small', 'text-center', 'text-body-secondary');

    cardBody.append(title, valueSelect, valueInput, modParagraph, bonusParagraph);
    card.append(cardBody);
    col.append(card);
    charList.append(col);

    charControls[key] = { value: valueSelect, input: valueInput, mod: modParagraph, bonus: bonusParagraph };
});

const abilityModeButtons = document.querySelectorAll('[data-ability-mode]');
const rolledHint = document.getElementById('rolled-hint');
const renderAbilityMode = () => {
    abilityModeButtons.forEach((button) => button.classList.toggle('active', button.dataset.abilityMode === abilityMode));
    rolledHint.classList.toggle('d-none', abilityMode !== 'rolled');
    Object.values(charControls).forEach(({ value, input }) => {
        value.classList.toggle('d-none', abilityMode !== 'pointBuy');
        input.classList.toggle('d-none', abilityMode === 'pointBuy');
    });
};
const setAbilityMode = (mode) => {
    abilityMode = mode;
    // Al volver a point-buy, los valores se ajustan al rango permitido; el aviso de puntos muestra si el presupuesto se excede
    if (mode === 'pointBuy') {
        Object.keys(characteristics).forEach((key) => {
            characteristics[key] = Math.min(ABILITY_MAX, Math.max(ABILITY_MIN, characteristics[key]));
        });
    }
    renderAbilityMode();
    updateCharList();
};
abilityModeButtons.forEach((button) => {
    button.addEventListener('click', () => setAbilityMode(button.dataset.abilityMode));
});
renderAbilityMode();

// Tiradas de salvación en su propia sección
const savingRow = document.getElementById('saving-list');

Object.keys(characteristics).forEach((key) => {
    const col = document.createElement('div');
    col.classList.add('col-6', 'col-md-2');

    const card = document.createElement('div');
    card.classList.add('card', 'h-100');

    const cardBody = document.createElement('div');
    cardBody.classList.add('card-body', 'p-2', 'text-center');

    const title = document.createElement('h6');
    title.classList.add('card-title', 'mb-1');
    title.textContent = abilityNames[key];

    const savingMod = document.createElement('p');
    savingMod.classList.add('m-0', 'fs-4', 'fw-bold');

    cardBody.append(title, savingMod);
    card.append(cardBody);
    col.append(card);
    savingRow.append(col);

    charControls[key].saving = savingMod;
    charControls[key].savingCard = card;
});

const getPointsSpent = () => Object.values(characteristics)
    .reduce((total, value) => total + getBaseCost(value), 0);
const getBonusSpent = () => Object.values(characteristics)
    .reduce((total, value) => total + getBonusCost(value), 0);

function updateCharList() {
    const bonusPoints = getAbilityScoreImprovementPoints();
    const remaining = POINT_BUY_TOTAL - getPointsSpent();
    const remainingBonus = bonusPoints - getBonusSpent();
    const isPointBuy = abilityMode === 'pointBuy';
    pointsRemainingPrint.classList.toggle('d-none', !isPointBuy);
    if (isPointBuy) {
        pointsRemainingPrint.textContent = `Puntos disponibles: ${remaining}${bonusPoints ? ` · Puntos de mejora: ${remainingBonus}` : ''}`;
        pointsRemainingPrint.classList.toggle('text-danger', remaining < 0 || remainingBonus < 0);
    }

    const speciesBonuses = getSpeciesAbilityBonuses();
    Object.entries(characteristics).forEach(([key, value]) => {
        const speciesBonus = speciesBonuses[key];
        const score = getAbilityScore(key);
        const backgroundBonus = score - value - speciesBonus;
        const mod = calculateMod(score);
        const { value: valueSelect, input: valueInput, mod: modParagraph, bonus: bonusParagraph } = charControls[key];
        bonusParagraph.textContent = [
            speciesBonus ? `+${speciesBonus} de especie` : '',
            backgroundBonus ? `+${backgroundBonus} de trasfondo` : '',
        ].filter(Boolean).join(' · ');

        if (isPointBuy) {
            valueSelect.value = value;
            // Un valor solo está disponible si su coste adicional cabe en los puntos restantes
            Array.from(valueSelect.options).forEach((option) => {
                const score = Number(option.value);
                const extraBase = getBaseCost(score) - getBaseCost(value);
                const extraBonus = getBonusCost(score) - getBonusCost(value);
                option.disabled = score !== value && (extraBase > remaining || extraBonus > remainingBonus);
            });
        } else if (valueInput.valueAsNumber !== value) {
            // No se reescribe si ya coincide, para no interrumpir lo que el usuario escribe
            valueInput.value = value;
        }
        modParagraph.textContent = formatMod(mod);
    });

    renderStatBoxes();
    updateSavingThrows();
    updateSkills();
    renderInventory();
    renderSpells();
    saveCharacter();
}
// Manejo de caracteristicas


// Manejo de checkboxes de competencia (oculto; el elemento visible es la fila de la habilidad)
const createProficiencyCheckbox = (id) => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = id;
    checkbox.classList.add('d-none');
    return checkbox;
};

// Manejo de habilidades
const skillsList = document.getElementById('skills-list');
const skillsRemainingPrint = document.getElementById('skills-remaining');
const skillsBreakdownPrint = document.getElementById('skills-breakdown');
const skillControls = {};
let allowedSkills = new Set();
let expertiseSkills = new Set();
let skillChoiceLimit = 0;
let classSkillRule = { choose: 0, from: [] };
// Habilidades otorgadas por especie, dotes de origen y trasfondo (no cuentan para el límite de la clase)
let grantedSkillIds = new Set();

const mergeSkillSources = (a, b) => (a === 'all' || b === 'all' ? 'all' : [...new Set([...a, ...b])]);

const getSubclassSkillRule = () => {
    const rule = { choose: 0, from: [] };
    const config = getSubclassConfig();
    const subclass = config?.subclasses?.[subclassSelect.value];
    if (!subclass || !isSubclassAvailable()) return rule;

    getSubclassFeatures(subclass)
        .filter((feature) => feature.level <= level && feature.grants?.skillChoices)
        .forEach(({ grants: { skillChoices } }) => {
            rule.choose += skillChoices.choose;
            rule.from = mergeSkillSources(rule.from, skillChoices.from);
        });
    return rule;
};

// Bonificador de pruebas de Thaumaturge / Magician: suma el modificador de WIS (mínimo +1) a las habilidades indicadas
const getAbilityCheckBonus = (skillId) => getClassChoiceList()
    .filter((choice) => isClassChoiceVisible(choice) && choice.options)
    .flatMap((choice) => getClassChoiceSlots(choice).map((value) => getChoiceOption(choice, getChoiceOptionId(value))))
    .map((option) => option?.grants?.abilityCheckBonus)
    .filter((bonus) => bonus?.skills.includes(skillId))
    .reduce((sum, bonus) => sum + Math.max(calculateMod(getAbilityScore(bonus.bonusFrom.toLowerCase())), bonus.minimum ?? 0), 0);

// Habilidades que concede la especie por elección: se marcan en Habilidades, no en la sección de especie
const getSpeciesSkillChoices = () => (getSpeciesConfig()?.choices ?? [])
    .filter((choice) => SPECIES_SKILL_CHOICES.includes(choice.id));

// keenSenses guarda "Insight" y el id de la habilidad es "insight"
const toSkillId = (value) => (value ? value[0].toLowerCase() + value.slice(1) : '');

// Habilidades fijas o de dotes de origen y trasfondo: no se pueden desmarcar
const getLockedSkillIds = () => new Set([
    ...(SPECIES_FIXED_SKILLS[speciesId] ?? []),
    ...getOriginPicks('proficiency'),
    ...(getBackgroundConfig()?.custom ? [] : getBackgroundSkills(getBackgroundConfig(), backgroundChoices)),
].filter((id) => skills[id]));

// Custom Background elige sus habilidades en la sección de Habilidades
const getBackgroundSkillChoiceCount = () => (getBackgroundConfig()?.custom ? getBackgroundConfig().skillChoices : 0);
const getChosenBackgroundSkills = () => (getBackgroundConfig()?.custom
    ? (backgroundChoices.skills ?? []).filter((id) => skills[id])
    : []);
const canAssignBackgroundSkill = (skillId) => !grantedSkillIds.has(skillId)
    && getChosenBackgroundSkills().length < getBackgroundSkillChoiceCount();

const releaseBackgroundSkill = (skillId) => {
    if (backgroundChoices.skills) backgroundChoices.skills = backgroundChoices.skills.filter((id) => id !== skillId);
};

// Hueco libre de la especie donde cabe la habilidad, si la especie la ofrece
const findSpeciesSkillSlot = (skillId) => {
    for (const choice of getSpeciesSkillChoices()) {
        const option = getSpeciesChoiceOptions(choice).find((entry) => toSkillId(entry.id) === skillId);
        const values = getSpeciesChoiceValues(choice);
        const index = values.indexOf('');
        if (option && index !== -1 && !values.includes(option.id)) return { choice, index, value: option.id, values };
    }
    return null;
};

const assignSpeciesSkill = (skillId) => {
    const slot = findSpeciesSkillSlot(skillId);
    if (!slot) return false;
    const next = [...slot.values];
    next[slot.index] = slot.value;
    speciesChoiceState[slot.choice.id] = next;
    return true;
};

const releaseSpeciesSkill = (skillId) => {
    getSpeciesSkillChoices().forEach((choice) => {
        const values = getSpeciesChoiceValues(choice);
        if (!values.some((value) => toSkillId(value) === skillId)) return;
        speciesChoiceState[choice.id] = values.map((value) => (toSkillId(value) === skillId ? '' : value));
    });
};

const getOriginProficiencyCount = () => getOriginItems()
    .flatMap((item) => item.choices ?? [])
    .filter((subChoice) => subChoice.type === 'proficiency')
    .reduce((total, subChoice) => total + subChoice.choose, 0);

// Una habilidad marcada usa primero un hueco de especie, después uno de clase y por último el de Custom Background
const assignSkill = (skillId) => {
    if (assignSpeciesSkill(skillId)) {
        noteSkillSource('species');
        return;
    }
    const classPicks = Object.keys(skillControls)
        .filter((id) => skillControls[id].checkbox.checked && !grantedSkillIds.has(id)).length;
    if ((!allowedSkills.has(skillId) || classPicks > skillChoiceLimit) && canAssignBackgroundSkill(skillId)) {
        backgroundChoices.skills = [...getChosenBackgroundSkills(), skillId];
        noteSkillSource('background');
        return;
    }
    noteSkillSource('class');
};

// Orden en que se empezaron a usar las fuentes de competencias (clase/subclase comparten grupo "class")
const skillSourceOrder = [];
const noteSkillSource = (group) => {
    if (!skillSourceOrder.includes(group)) skillSourceOrder.push(group);
};

// Cada fuente con sus competencias totales y usadas; clase y subclase reparten el grupo de clase en orden.
// Especie va primera por defecto; las fuentes usadas se reordenan en updateSkillsBreakdown
const getSkillSources = (subclassChoose, classPicks) => [
    {
        group: 'species',
        label: 'Especie',
        total: getSpeciesSkillChoices().reduce((total, choice) => total + choice.choose, 0),
        used: getSpeciesSkillChoices().flatMap((choice) => getSpeciesChoiceValues(choice)).filter(Boolean).length,
    },
    { group: 'class', label: 'Clase', total: classSkillRule.choose, used: Math.min(classPicks, classSkillRule.choose) },
    { group: 'class', label: 'Subclase', total: subclassChoose, used: Math.max(classPicks - classSkillRule.choose, 0) },
    { group: 'background', label: 'Trasfondo', total: getBackgroundSkillChoiceCount(), used: getChosenBackgroundSkills().length },
    { group: 'origin', label: 'Dote de origen', total: getOriginProficiencyCount(), used: getOriginPicks('proficiency').length },
].filter((source) => source.total > 0);

// Lo restante de cada fuente; las fuentes ya usadas van primero, en el orden en que se usaron
const updateSkillsBreakdown = (sources) => {
    const rank = (source) => {
        const index = skillSourceOrder.indexOf(source.group);
        return source.used > 0 && index !== -1 ? index : Number.MAX_SAFE_INTEGER;
    };
    const ordered = [...sources].sort((a, b) => rank(a) - rank(b));
    skillsBreakdownPrint.textContent = ordered
        .map((source) => `${source.label}: ${source.total - source.used}`)
        .join(' · ');
};

const updateSkills = () => {
    const subclassRule = getSubclassSkillRule();
    skillChoiceLimit = classSkillRule.choose + subclassRule.choose;
    const from = mergeSkillSources(classSkillRule.from, subclassRule.from);
    allowedSkills = new Set(from === 'all' ? Object.keys(skills) : from);
    const previousGranted = grantedSkillIds;
    grantedSkillIds = getGrantedSkillIds();
    // Al cambiar de especie o trasfondo, lo que ya no se otorga no debe quedar como pick de clase
    previousGranted.forEach((id) => {
        if (!grantedSkillIds.has(id) && skillControls[id]) skillControls[id].checkbox.checked = false;
    });

    // Las habilidades otorgadas siempre están marcadas y no cuentan para el límite de la clase
    Object.entries(skillControls).forEach(([id, { checkbox }]) => {
        if (grantedSkillIds.has(id)) checkbox.checked = true;
        else if (!allowedSkills.has(id)) checkbox.checked = false;
    });
    const countClassSkills = () => Object.keys(skillControls)
        .filter((id) => skillControls[id].checkbox.checked && !grantedSkillIds.has(id)).length;
    if (countClassSkills() > skillChoiceLimit) {
        Object.entries(skillControls).forEach(([id, { checkbox }]) => {
            if (!grantedSkillIds.has(id)) checkbox.checked = false;
        });
    }
    const checkedCount = countClassSkills();
    const sources = getSkillSources(subclassRule.choose, checkedCount);
    updateSelectionWarnings(sources.reduce((total, source) => total + Math.max(source.total - source.used, 0), 0));
    updateSkillsBreakdown(sources);

    const lockedSkillIds = getLockedSkillIds();
    const jackBonus = hasClassFeature('Jack of All Trades') ? Math.floor(pb / 2) : 0;
    Object.entries(skillControls).forEach(([id, { name, ability, paragraph, modifier, item, checkbox }]) => {
        const locked = lockedSkillIds.has(id);
        const expert = checkbox.checked && expertiseSkills.has(id);
        const mod = calculateMod(getAbilityScore(ability))
            + (checkbox.checked ? pb : jackBonus)
            + (expert ? pb : 0)
            + getAbilityCheckBonus(id);
        paragraph.textContent = `${name}${expert ? ' (Expertise)' : ''}`;
        modifier.textContent = formatMod(mod);
        // Se puede marcar si queda un hueco de especie o trasfondo para la habilidad o un pick de clase libre
        const canPick = Boolean(findSpeciesSkillSlot(id))
            || (allowedSkills.has(id) && checkedCount < skillChoiceLimit)
            || canAssignBackgroundSkill(id);
        checkbox.disabled = locked || (!checkbox.checked && !canPick);

        item.classList.toggle('border-warning', checkbox.checked);
        item.classList.toggle('text-warning', checkbox.checked);
        item.classList.toggle('skill-item-unavailable', checkbox.disabled && !locked);
        item.classList.toggle('skill-item-species', grantedSkillIds.has(id));
    });
};

const updateSelectionWarnings = (missingSkills) => {
    const classMissing = classSelect.value === '0';
    classSelect.classList.toggle('is-invalid', classMissing);
    classStatus.textContent = classMissing ? 'Falta seleccionar una clase.' : '';
    classStatus.classList.toggle('text-danger', classMissing);

    const subclassMissing = isSubclassAvailable() && !subclassSelect.value;
    subclassSelect.classList.toggle('is-invalid', subclassMissing);
    subclassStatus.textContent = subclassMissing ? 'Falta seleccionar una subclase.' : '';
    subclassStatus.classList.toggle('text-danger', subclassMissing);

    const skillsMissing = missingSkills > 0;
    skillsRemainingPrint.textContent = skillsMissing
        ? `Faltan ${missingSkills} competencias en habilidades.`
        : 'Competencias en habilidades disponibles: 0';
    skillsRemainingPrint.classList.toggle('text-danger', skillsMissing);
};

const applySkillChoices = (characterClass) => {
    const { choose = 0, from = [] } = characterClass?.skillChoices ?? {};
    classSkillRule = { choose, from };
    Object.values(skillControls).forEach(({ checkbox }) => { checkbox.checked = false; });
    updateSkills();
};

const buildSkillsList = () => {
    Object.entries(skills).forEach(([id, skill]) => {
        const skillsListItem = document.createElement('li');
        skillsListItem.classList.add('col');

        const skillCard = document.createElement('div');
        skillCard.classList.add('skill-item', 'card', 'flex-row', 'd-flex', 'justify-content-between', 'align-items-center', 'p-2');

        const skillParaph = document.createElement('p');
        skillParaph.classList.add('m-0');

        const skillModifier = document.createElement('p');
        skillModifier.classList.add('m-0', 'fw-semibold');

        const checkbox = createProficiencyCheckbox(`skill-prof-${id}`);
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) assignSkill(id);
            else {
                releaseSpeciesSkill(id);
                releaseBackgroundSkill(id);
            }
            renderSpecies();
            renderClassChoices();
            updateCharList();
        });
        skillCard.addEventListener('click', () => {
            if (!checkbox.disabled) checkbox.click();
        });

        skillControls[id] = { name: skill.name, ability: skill.ability, paragraph: skillParaph, modifier: skillModifier, item: skillCard, checkbox };
        skillCard.append(skillParaph, skillModifier, checkbox);
        skillsListItem.append(skillCard);
        skillsList.append(skillsListItem);
    });
    updateSkills();
};
// Manejo de habilidades


// Manejo de tiros de salvación
let proficientSavingThrows = new Set();

const updateSavingThrows = () => {
    Object.entries(charControls).forEach(([key, { saving, savingCard }]) => {
        const proficient = proficientSavingThrows.has(key);
        const mod = calculateMod(getAbilityScore(key)) + (proficient ? pb : 0);

        saving.textContent = formatMod(mod);
        savingCard.classList.toggle('border-warning', proficient);
        savingCard.classList.toggle('text-warning', proficient);
    });
};

const applySavingThrowProficiencies = (characterClass) => {
    proficientSavingThrows = new Set(characterClass?.savingThrows ?? []);
    updateSavingThrows();
};
// Manejo de tiros de salvación


// Manejo de info de clases
const classSelect = document.getElementById('class-select');
const classStatus = document.getElementById('class-status');
const classInfoList = document.getElementById('class-info-list');
const classInfoTitle = document.createElement('h3')

const armorNames = {
    light: 'Ligera',
    medium: 'Media',
    heavy: 'Pesada',
    shields: 'Escudos',
};
const armorRestrictionNames = {
    nonMetal: 'No metálica',
};
const weaponNames = {
    simple: 'Simples',
    martial: 'Marciales',
    clubs: 'Garrotes',
    daggers: 'Dagas',
    darts: 'Dardos',
    handCrossbows: 'Ballestas de mano',
    javelins: 'Jabalinas',
    lightCrossbows: 'Ballestas ligeras',
    longswords: 'Espadas largas',
    maces: 'Mazas',
    quarterstaffs: 'Bastones',
    rapiers: 'Estoques',
    scimitars: 'Cimitarras',
    shortswords: 'Espadas cortas',
    sickles: 'Hoces',
    slings: 'Hondas',
    spears: 'Lanzas',
};
const toolNames = {
    'Musical instrument': 'Instrumento musical',
    'Herbalism kit': 'Kit de herboristería',
    'Thieves tools': 'Herramientas de ladrón',
    'Artisan tool or musical instrument': 'Herramienta de artesano o instrumento musical',
};

const translate = (names, keys) => keys.map((key) => names[key] ?? key);

const createInfoItem = (label, value) => {
    const item = document.createElement('li');
    item.textContent = `${label}: ${value}`;
    return item;
};

const createInfoSubList = (label, values) => {
    const item = document.createElement('li');
    item.append(label + ':');
    const subList = document.createElement('ul');
    values.forEach((value) => {
        const subItem = document.createElement('li');
        subItem.textContent = value;
        subList.append(subItem);
    });
    item.append(subList);
    return item;
};

const createProficienciesItem = ({ armor, armorRestrictions = [], weapons, tools }) => {
    const item = document.createElement('li');
    item.append('Proficiencias:');
    const subList = document.createElement('ul');

    if (armor.length) {
        let armorText = translate(armorNames, armor).join(', ');
        if (armorRestrictions.length) {
            armorText += ` (${translate(armorRestrictionNames, armorRestrictions).join(', ')})`;
        }
        subList.append(createInfoItem('Armadura', armorText));
    }
    if (weapons.length) {
        subList.append(createInfoSubList('Armas', translate(weaponNames, weapons)));
    }
    if (tools.length) {
        subList.append(createInfoSubList('Herramientas', translate(toolNames, tools)));
    }
    if (!subList.children.length) {
        const noneItem = document.createElement('li');
        noneItem.textContent = 'Ninguna';
        subList.append(noneItem);
    }

    item.append(subList);
    return item;
};



const renderClassInfo = (characterClass) => {
    classInfoList.replaceChildren(
        createInfoItem('Nombre', characterClass.name),
        createInfoItem('Dado de Golpe', `d${characterClass.hitDice}`),
        createInfoItem('Habilidad Principal', translate(abilityNames, characterClass.primaryAbility).join(', ')),
        createProficienciesItem(characterClass.proficiencies),
        createInfoItem('Saving Throws', translate(abilityNames, characterClass.savingThrows).join(', ')),
        createInfoItem(
            'Spellcasting',
            characterClass.spellcastingAbility ? abilityNames[characterClass.spellcastingAbility] : 'Ninguno'
        ),
    );
};

classInfoTitle.textContent = 'No hay clase seleccionada';
classInfoTitle.classList.add('fst-italic')
classInfoList.before(classInfoTitle);

let classes = {}
let subclasses = {};
let classFeatures = {};
let skills = {};
let selectedClass = {};

classSelect.addEventListener('change', () => {
    classInfoTitle.textContent = ''

    classChoiceState = {};
    preparedSpells = [];
    // Los PV tirados dependen del dado de golpe de la clase, así que se reinician al cambiarla
    rolledHp = null;
    hpRolledInput.value = '';
    Object.keys(characteristics).forEach((key) => {
        characteristics[key] = ABILITY_MIN;
    });

    const classId = classSelect.value;
    applyClassBorderColor(classId);
    if (classSelect.value === '0') {
        classInfoTitle.textContent = 'No hay clase seleccionada';
        classInfoTitle.classList.add('fst-italic')
        classInfoList.textContent = '';
        selectedClass = {};
        applySkillChoices(null);
        applySavingThrowProficiencies(null);

    } else {
        classInfoTitle.textContent = 'Información de la clase'
        classInfoTitle.classList.remove('fst-italic')
        selectedClass = classes[classId];
        renderClassInfo(selectedClass);
        applySkillChoices(selectedClass);
        applySavingThrowProficiencies(selectedClass);
    };
    classInfoList.before(classInfoTitle);
    populateSubclassOptions();
    updateSubclassControls();
    renderFeatures();
    renderClassChoices();
    updateCharList();
})
// Manejo de info de clases





// Manejo de subclases y rasgos
const subclassWrapper = document.getElementById('subclass-wrapper');
const subclassLabel = document.getElementById('subclass-label');
const subclassSelect = document.getElementById('subclass-select');
const subclassStatus = document.getElementById('subclass-status');
const featuresList = document.getElementById('features-list');

const getSubclassConfig = () => subclasses.classes?.[classSelect.value] ?? null;

const DEFAULT_SUBCLASS_LEVEL = 3;
const getSubclassLevel = (config) => config?.subclassLevel ?? DEFAULT_SUBCLASS_LEVEL;

const isSubclassAvailable = () => {
    const config = getSubclassConfig();
    return Boolean(config) && level >= getSubclassLevel(config);
};

const populateSubclassOptions = () => {
    const config = getSubclassConfig();
    subclassSelect.replaceChildren(new Option('-- Seleccionar subclase --', ''));
    Object.entries(config?.subclasses ?? {}).forEach(([id, subclass]) => {
        subclassSelect.append(new Option(subclass.name, id));
    });
};

const updateSubclassControls = () => {
    subclassWrapper.classList.toggle('d-none', !isSubclassAvailable());
    subclassLabel.textContent = getSubclassConfig()?.subclassName ?? 'Subclase';
};

subclassSelect.addEventListener('change', () => {
    renderFeatures();
    updateSkills();
    renderInventory();
    saveCharacter();
});

const createMessage = (text) => {
    const paragraph = document.createElement('p');
    paragraph.classList.add('fst-italic', 'm-0');
    paragraph.textContent = text;
    return paragraph;
};

const createSeparator = () => {
    const separator = document.createElement('hr');
    separator.classList.add('border-2', 'opacity-75', 'my-4');
    return separator;
};

const createFeatureElement = (feature) => {
    const article = document.createElement('article');
    article.classList.add('mb-3');
    if (feature.level > level) {
        article.classList.add('text-body-tertiary', 'fst-italic');
    }

    const title = document.createElement('h3');
    title.classList.add('h5', 'mb-1');
    title.textContent = feature.name;

    const subtitle = document.createElement('h4');
    subtitle.classList.add('h6', 'text-body-secondary');
    subtitle.textContent = feature.subtitle ?? `Nivel ${feature.level} · ${feature.source}`;

    article.append(title, subtitle);
    // Las características de clase aún no tienen descripción en los datos
    if (feature.description) {
        const paragraph = document.createElement('p');
        paragraph.classList.add('small');
        paragraph.textContent = feature.description;
        article.append(paragraph);
    }
    return article;
};

const getSubclassFeatures = (subclass) => Object.entries(subclass.features ?? {})
    .flatMap(([featureLevel, features]) => features.map((feature) => ({ ...feature, level: Number(featureLevel), source: subclass.name })));

// Las entradas de tipo "subclass" solo marcan el nivel; sus rasgos están en subclasses.json
const getClassFeatures = () => (classFeatures[classSelect.value]?.classFeatures ?? [])
    .flatMap((entry) => entry.features
        .filter((feature) => feature.type === 'class')
        .map((feature) => ({ ...feature, level: entry.level, source: classes[classSelect.value]?.name ?? '' })));

// Cada mejora de característica alcanzada suma puntos a la distribución de características
const getAbilityScoreImprovementPoints = () => ASI_POINTS * getClassFeatures()
    .filter((feature) => feature.name === 'Ability Score Improvement' && feature.level <= level).length;

const hasClassFeature = (name) => getClassFeatures().some((feature) => feature.name === name && feature.level <= level);

const hasSubclassFeature = (featureId) => {
    const subclass = getSubclassConfig()?.subclasses?.[subclassSelect.value];
    return isSubclassAvailable() && Boolean(subclass)
        && getSubclassFeatures(subclass).some((feature) => feature.id === featureId && feature.level <= level);
};

// Velocidad extra de Movimiento sin armadura del monje según su nivel
const UNARMORED_MOVEMENT_BONUS = [[18, 30], [14, 25], [10, 20], [6, 15], [2, 10]];
const FAST_MOVEMENT_BONUS = 10;
const getUnarmoredMovementBonus = () => UNARMORED_MOVEMENT_BONUS.find(([minLevel]) => level >= minLevel)?.[1] ?? 0;

const renderFeatures = () => {
    const originElements = [...getSpeciesFeatures(), ...getBackgroundFeatures()].map(createFeatureElement);
    if (!classSelect.value) {
        featuresList.replaceChildren(...originElements, createMessage('No hay clase seleccionada.'));
        return;
    }

    const config = getSubclassConfig();
    const subclass = config?.subclasses?.[subclassSelect.value];
    const features = getClassFeatures();
    if (isSubclassAvailable() && subclass) {
        features.push(...getSubclassFeatures(subclass));
    }
    // Sort es estable: a igual nivel, los rasgos de clase quedan antes que los de subclase
    features.sort((a, b) => a.level - b.level);

    const unlockedCount = features.filter((feature) => feature.level <= level).length;
    const showSeparator = unlockedCount > 0 && unlockedCount < features.length;
    const elements = features.flatMap((feature, index) => {
        const element = createFeatureElement(feature);
        return showSeparator && index === unlockedCount ? [createSeparator(), element] : [element];
    });

    if (config && !isSubclassAvailable()) {
        elements.push(createMessage(`La subclase se elige al nivel ${getSubclassLevel(config)}.`));
    } else if (config && !subclass) {
        elements.push(createMessage('Selecciona una subclase para ver sus rasgos.'));
    }
    featuresList.replaceChildren(...originElements, ...elements);
};
// Manejo de subclases y rasgos


// Elecciones de clase
const classChoicesList = document.getElementById('class-choices-list');
const featChoicesAfter = document.getElementById('feat-choices-after');
const expertiseChoicesAfter = document.getElementById('expertise-choices-after');
const classChoicesStatus = document.getElementById('class-choices-status');
let classChoices = {};
let choiceCatalogs = {};
let spellcastingData = {};
let spellProgression = {};
// Forma: { [choiceId]: [valor de cada tarjeta] }
let classChoiceState = {};

const IMPLEMENTED_CLASS_CHOICE_SELECTIONS = ['oneOf', 'choice', 'skill', 'skillExpertise', 'weapon', 'feat', 'metamagic', 'invocation'];

const getClassChoiceList = () => classChoices.classes?.[classSelect.value]?.choices ?? [];

const isClassChoiceVisible = (choice) => choice.featureLevel <= level;

const getClassChoiceSlots = (choice) => {
    const saved = classChoiceState[choice.id] ?? [];
    return Array.from({ length: choice.choose }, (_, index) => saved[index] ?? '');
};

const getCatalogItems = (catalogId) => choiceCatalogs.catalogs?.[catalogId]?.items ?? [];
const getCatalogItem = (catalogId, itemId) => getCatalogItems(catalogId).find((item) => item.id === itemId);

const getFeatCandidates = (catalogId, constraints) => getCatalogItems(catalogId)
    .filter((item) => !constraints?.featCategory || item.category === constraints.featCategory);

const getChoiceOption = (choice, optionId) => (choice.options ?? []).find((option) => option.id === optionId);

// Una opción guarda "optionId" o "optionId:pick1,pick2"; ningún ID contiene ":" ni ","
const getChoiceOptionId = (value) => (value ?? '').split(':')[0];
const getChoiceFeatId = (value) => (value ?? '').split(':')[1] ?? '';

// Cuántas elecciones pide la opción: feat (1), spells (choose) o cantrips extra (grants.extraCantrips)
const getOptionPickCount = (option) => {
    if (!option) return 0;
    if (option.selection === 'feat') return 1;
    if (option.selection === 'spells') return option.choose ?? 0;
    return option.grants?.extraCantrips ?? 0;
};

const getClassCantrips = () => (spellcastingData.spells ?? [])
    .filter((spell) => spell.level === 0 && spell.classes?.includes(classSelect.value));

const getOptionPickPool = (option) => {
    if (option.selection === 'feat') return getFeatCandidates(option.catalog, option.constraints);
    if (option.selection === 'spells') return getCatalogItems(option.catalog);
    return getClassCantrips();
};

const getOptionPicks = (value, count) => {
    const picks = getChoiceFeatId(value).split(',');
    return Array.from({ length: count }, (_, index) => picks[index] ?? '');
};

const buildOptionValue = (optionId, picks) => (picks.some(Boolean) ? `${optionId}:${picks.join(',')}` : optionId);

// Ids de dotes elegidas en elecciones de clase (estilos de combate, dotes generales) y en dotes de origen
const getClassChoiceFeatIds = (choice) => getClassChoiceSlots(choice).map((value) => {
    if (choice.selection === 'feat') return value;
    const option = getChoiceOption(choice, getChoiceOptionId(value));
    return option?.selection === 'feat' ? getOptionPicks(value, 1)[0] : '';
});

const getTakenFeatIds = () => new Set([
    ...getOriginItems().map((item) => item.id),
    ...getClassChoiceList().filter(isClassChoiceVisible).flatMap(getClassChoiceFeatIds),
].filter(Boolean));

const isChoiceSlotComplete = (choice, value) => {
    if (!value) return false;
    if (choice.selection !== 'choice' && choice.selection !== 'oneOf') return true;
    const option = getChoiceOption(choice, getChoiceOptionId(value));
    return getOptionPicks(value, getOptionPickCount(option)).every(Boolean);
};

const getChosenInvocationIds = () => getClassChoiceList()
    .filter((choice) => isClassChoiceVisible(choice) && choice.selection === 'invocation')
    .flatMap((choice) => getClassChoiceSlots(choice))
    .filter(Boolean);

const meetsInvocationPrerequisites = (item, chosenInvocationIds) => {
    const prerequisites = item.prerequisites ?? {};
    const levelOk = !prerequisites.warlockLevel || level >= prerequisites.warlockLevel;
    return levelOk && (prerequisites.invocations ?? []).every((id) => chosenInvocationIds.includes(id));
};

const getSkillCandidates = (choice) => {
    const allowed = choice.constraints?.allowedSkills;
    return Object.keys(skills).filter((id) => {
        if (allowed && !allowed.includes(id)) return false;
        return !choice.constraints?.mustAlreadyBeProficient || skillControls[id]?.checkbox.checked;
    });
};

const isValidClassChoiceValue = (choice, value, previousValues) => {
    if (choice.selection === 'oneOf' || choice.selection === 'choice') {
        const option = getChoiceOption(choice, getChoiceOptionId(value));
        if (!option) return false;
        const count = getOptionPickCount(option);
        if (!count) return !value.includes(':');
        const filled = getOptionPicks(value, count).filter(Boolean);
        const pool = getOptionPickPool(option);
        return filled.every((id) => pool.some((item) => item.id === id)) && new Set(filled).size === filled.length;
    }
    if (choice.selection === 'skill' || choice.selection === 'skillExpertise') {
        if (!getSkillCandidates(choice).includes(value)) return false;
        return !(choice.constraints?.unique && previousValues.includes(value));
    }
    if (choice.selection === 'weapon') {
        const weapon = weaponsById[value];
        if (!weapon?.mastery || !isWeaponProficient(weapon)) return false;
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
        return !repeated && meetsInvocationPrerequisites(item, getChosenInvocationIds());
    }
    return false;
};

// Repite hasta estabilizar: quitar una invocación puede invalidar a otra que dependía de ella
const sanitizeClassChoices = (visibleChoices) => {
    let changed = true;
    while (changed) {
        changed = false;
        const acceptedInvocations = [];
        visibleChoices.forEach((choice) => {
            const slots = getClassChoiceSlots(choice);
            slots.forEach((value, index) => {
                const previous = choice.selection === 'invocation' ? acceptedInvocations : slots.slice(0, index);
                if (value && !isValidClassChoiceValue(choice, value, previous)) {
                    slots[index] = '';
                    changed = true;
                } else if (value && choice.selection === 'invocation') {
                    acceptedInvocations.push(value);
                }
            });
            classChoiceState[choice.id] = slots;
        });
    }
};

const setClassChoiceValue = (choice, index, value) => {
    const slots = getClassChoiceSlots(choice);
    slots[index] = value;
    classChoiceState[choice.id] = slots;
    renderClassChoices();
    saveCharacter();
};

const createOptionDetails = (option) => {
    const details = [];
    if (option.description) {
        const paragraph = document.createElement('p');
        paragraph.classList.add('ms-4', 'm-0', 'small');
        paragraph.textContent = option.description;
        details.push(paragraph);
    }
    if (option.selection && option.selection !== 'feat' && option.selection !== 'spells') {
        details.push(createMessage(`TODO: Implement ${option.selection} selection`));
    }
    Object.keys(option.grants ?? {})
        .filter((grant) => grant !== 'extraCantrips' && grant !== 'abilityCheckBonus')
        .forEach((grant) => {
            details.push(createMessage(`TODO: Implement ${grant} grant`));
        });
    return details;
};

const createOptionItem = (name, option, checked, onSelect, extra = []) => {
    const wrapper = document.createElement('div');
    wrapper.classList.add('mb-2');

    const formCheck = document.createElement('div');
    formCheck.classList.add('form-check');

    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.id = `${name}-${option.id}`;
    input.value = option.id;
    input.checked = checked;
    input.classList.add('form-check-input');
    input.addEventListener('change', () => onSelect(option.id));

    const label = document.createElement('label');
    label.htmlFor = input.id;
    label.classList.add('form-check-label', 'fw-semibold');
    label.textContent = option.name;

    formCheck.append(input, label);
    wrapper.append(formCheck, ...createOptionDetails(option), ...extra);
    return wrapper;
};

const createFeatOptions = (name, catalogId, constraints, selectedId, onSelect) => getFeatCandidates(catalogId, constraints)
    .map((feat) => createOptionItem(name, feat, feat.id === selectedId, onSelect))
    .filter(Boolean);

// Los <option> no admiten iconos: la descripción va en title (tooltip nativo al recorrer la lista)
const createOption = (name, value, description) => {
    const option = new Option(name, value);
    if (description) option.title = description;
    return option;
};

// Icono "i" junto a la etiqueta con la descripción de la opción elegida
const createSelectedInfo = (description) => (description ? [createInfoIcon(description)] : []);

const createSkillSelect = (choice, index, slots) => {
    const selectId = `class-choice-${choice.id}-${index}`;

    const label = document.createElement('label');
    label.htmlFor = selectId;
    label.classList.add('form-label');
    label.textContent = 'Habilidad';

    const taken = choice.constraints?.unique ? slots.filter((value, i) => i !== index && value) : [];
    const select = document.createElement('select');
    select.id = selectId;
    select.classList.add('form-select');
    select.append(new Option('-- Seleccionar habilidad --', ''));
    getSkillCandidates(choice)
        .filter((id) => !taken.includes(id))
        .forEach((id) => select.append(createOption(skills[id].name, id, skills[id].description)));
    select.value = slots[index];
    select.addEventListener('change', () => setClassChoiceValue(choice, index, select.value));

    return [label, ...createSelectedInfo(skills[slots[index]]?.description), select];
};

const createInvocationRequirements = (choice, item) => {
    const prerequisites = item.prerequisites ?? {};
    const requirements = [];
    if (prerequisites.warlockLevel) requirements.push(`Requiere nivel de brujo ${prerequisites.warlockLevel}.`);
    if (prerequisites.invocations?.length) {
        const names = prerequisites.invocations.map((id) => getCatalogItem(choice.catalog, id)?.name ?? id);
        requirements.push(`Requiere: ${names.join(', ')}.`);
    }
    if (prerequisites.condition) requirements.push(prerequisites.condition);
    return requirements.map((text) => {
        const paragraph = document.createElement('p');
        paragraph.classList.add('small', 'text-body-secondary', 'm-0');
        paragraph.textContent = text;
        return paragraph;
    });
};

// Select de catálogo (metamagia, invocaciones); muestra la descripción del elemento elegido
const createCatalogSelect = (choice, index, slots, candidates, labelText, formatItem) => {
    const selectId = `class-choice-${choice.id}-${index}`;

    const label = document.createElement('label');
    label.htmlFor = selectId;
    label.classList.add('form-label');
    label.textContent = labelText;

    const select = document.createElement('select');
    select.id = selectId;
    select.classList.add('form-select');
    select.append(new Option('-- Seleccionar --', ''));
    candidates.forEach((item) => select.append(createOption(formatItem(item), item.id, item.description)));
    select.value = slots[index];
    select.addEventListener('change', () => setClassChoiceValue(choice, index, select.value));

    const details = [];
    const current = getCatalogItem(choice.catalog, slots[index]);
    if (current?.description) {
        const paragraph = document.createElement('p');
        paragraph.classList.add('small', 'mt-2', 'mb-0');
        paragraph.textContent = current.description;
        details.push(paragraph);
    }
    if (choice.selection === 'invocation' && current) details.push(...createInvocationRequirements(choice, current));

    return [label, select, ...details];
};

// Elecciones anidadas de una opción: radios para feats, selects para cantrips o conjuros
const createOptionPicks = (choice, index, slots, option, count) => {
    const picks = getOptionPicks(slots[index], count);
    if (option.selection === 'feat') {
        return createFeatOptions(
            `class-choice-${choice.id}-${index}-${option.id}-feat`,
            option.catalog,
            option.constraints,
            picks[0],
            (featId) => setClassChoiceValue(choice, index, buildOptionValue(option.id, [featId])),
        );
    }
    const pool = getOptionPickPool(option);
    const describe = (item) => spellsById[item.id]?.description ?? item.description;
    return picks.flatMap((pick, pickIndex) => {
        const taken = picks.filter((id, i) => i !== pickIndex && id);
        const selectId = `class-choice-${choice.id}-${index}-${option.id}-${pickIndex}`;

        const label = document.createElement('label');
        label.htmlFor = selectId;
        label.classList.add('form-label');
        label.textContent = `Truco ${pickIndex + 1}`;

        const select = document.createElement('select');
        select.id = selectId;
        select.classList.add('form-select');
        select.append(new Option('-- Seleccionar --', ''));
        pool
            .filter((item) => !taken.includes(item.id))
            .forEach((item) => select.append(createOption(item.name, item.id, describe(item))));
        select.value = pick;
        select.addEventListener('change', () => {
            const next = [...picks];
            next[pickIndex] = select.value;
            setClassChoiceValue(choice, index, buildOptionValue(option.id, next));
        });

        const current = pool.find((item) => item.id === pick);
        return [label, ...createSelectedInfo(current && describe(current)), select];
    });
};

const createChoiceCardContent = (choice, index, slots) => {
    if (choice.selection === 'oneOf' || choice.selection === 'choice') {
        const name = `class-choice-${choice.id}-${index}`;
        const selectedOptionId = getChoiceOptionId(slots[index]);
        return (choice.options ?? []).map((option) => {
            const selected = selectedOptionId === option.id;
            const count = getOptionPickCount(option);
            const nested = selected && count ? createOptionPicks(choice, index, slots, option, count) : [];
            const nestedList = document.createElement('div');
            nestedList.classList.add('ms-4');
            nestedList.append(...nested);
            return createOptionItem(
                name,
                option,
                selected,
                (value) => setClassChoiceValue(choice, index, value),
                nested.length ? [nestedList] : [],
            );
        }).filter(Boolean);
    }
    if (choice.selection === 'feat') {
        return createFeatOptions(
            `class-choice-${choice.id}-${index}`,
            choice.catalog,
            choice.constraints,
            slots[index],
            (featId) => setClassChoiceValue(choice, index, featId),
        );
    }
    if (choice.selection === 'skill' || choice.selection === 'skillExpertise') {
        return createSkillSelect(choice, index, slots);
    }
    if (choice.selection === 'metamagic') {
        const taken = choice.constraints?.unique ? slots.filter((value, i) => i !== index && value) : [];
        const candidates = getCatalogItems(choice.catalog)
            .filter((item) => item.id === slots[index] || !taken.includes(item.id));
        return createCatalogSelect(
            choice,
            index,
            slots,
            candidates,
            'Opción de metamagia',
            (item) => `${item.name} (${item.costSorceryPoints} Puntos de hechicería)`,
        );
    }
    if (choice.selection === 'invocation') {
        const chosen = getChosenInvocationIds();
        const candidates = getCatalogItems(choice.catalog)
            .filter((item) => item.id === slots[index]
                || ((item.repeatable || !chosen.includes(item.id)) && meetsInvocationPrerequisites(item, chosen)));
        return createCatalogSelect(choice, index, slots, candidates, 'Invocación', (item) => item.name);
    }
    return [createMessage(`TODO: Implement ${choice.selection} selection`)];
};

const createClassChoiceCard = (choice, index, slots) => {
    const col = document.createElement('div');
    col.classList.add('col-12', 'col-md-6');

    const card = document.createElement('div');
    card.classList.add('card', 'h-100');

    const cardBody = document.createElement('div');
    cardBody.classList.add('card-body');

    const title = document.createElement('h4');
    title.classList.add('card-title', 'h6');
    title.textContent = `Selección ${index + 1}`;

    cardBody.append(title, ...createChoiceCardContent(choice, index, slots));
    card.append(cardBody);
    col.append(card);
    return col;
};

const removeWeaponMastery = (choice, weaponId) => {
    classChoiceState[choice.id] = getClassChoiceSlots(choice).filter((id) => id && id !== weaponId);
    renderClassChoices();
    saveCharacter();
};

const getMasteryDescription = (weapon) => (weaponMasteries[weapon.mastery]
    ? `${weapon.mastery}: ${weaponMasteries[weapon.mastery]}`
    : '');

// Una sola tarjeta: el select añade armas a la primera ranura libre y la lista muestra las elegidas
const createWeaponMasteryCard = (choice, slots) => {
    const col = document.createElement('div');
    col.classList.add('col-12');

    const card = document.createElement('div');
    card.classList.add('card');

    const cardBody = document.createElement('div');
    cardBody.classList.add('card-body');

    const chosen = slots.filter(Boolean);
    const selectId = `class-choice-${choice.id}-select`;

    const label = document.createElement('label');
    label.htmlFor = selectId;
    label.classList.add('form-label');
    label.textContent = 'Arma';

    const select = document.createElement('select');
    select.id = selectId;
    select.classList.add('form-select');
    select.disabled = chosen.length >= choice.choose;
    select.append(new Option('-- Seleccionar arma --', ''));
    Object.values(weaponsById)
        .filter((weapon) => weapon.mastery && isWeaponProficient(weapon) && !chosen.includes(weapon.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((weapon) => select.append(createOption(weapon.name, weapon.id, getMasteryDescription(weapon))));
    select.addEventListener('change', () => {
        const index = slots.indexOf('');
        if (select.value && index !== -1) setClassChoiceValue(choice, index, select.value);
    });

    cardBody.append(label, select);

    if (chosen.length === 0) {
        cardBody.append(createMessage('Sin armas seleccionadas.'));
    } else {
        const list = document.createElement('ul');
        list.classList.add('list-group', 'mt-3');
        chosen.forEach((weaponId) => {
            const weapon = weaponsById[weaponId];
            const item = document.createElement('li');
            item.classList.add('list-group-item', 'd-flex', 'justify-content-between', 'align-items-center');

            const info = document.createElement('span');
            const name = document.createElement('strong');
            name.textContent = weapon.name;
            info.append(name, ` (${weapon.mastery})`, ...createSelectedInfo(getMasteryDescription(weapon)));

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.classList.add('btn', 'btn-outline-danger', 'btn-sm');
            remove.textContent = 'Quitar';
            remove.addEventListener('click', () => removeWeaponMastery(choice, weaponId));

            item.append(info, remove);
            list.append(item);
        });
        cardBody.append(list);
    }

    card.append(cardBody);
    col.append(card);
    return col;
};

const createClassChoiceSection = (choice) => {
    const section = document.createElement('section');
    section.classList.add('mb-4');

    const title = document.createElement('h3');
    title.classList.add('h5');
    title.textContent = choice.name;

    const row = document.createElement('div');
    row.classList.add('row', 'g-3');
    const slots = getClassChoiceSlots(choice);
    if (choice.selection === 'weapon') {
        row.append(createWeaponMasteryCard(choice, slots));
    } else {
        row.append(...slots.map((_, index) => createClassChoiceCard(choice, index, slots)));
    }

    section.append(title);
    if (choice.description) {
        const description = document.createElement('p');
        description.classList.add('text-body-secondary', 'small');
        description.textContent = choice.description;
        section.append(description);
    }
    section.append(row);
    return section;
};

const updateClassChoicesStatus = (visibleChoices) => {
    const required = visibleChoices.filter((choice) => IMPLEMENTED_CLASS_CHOICE_SELECTIONS.includes(choice.selection));
    const total = required.reduce((sum, choice) => sum + choice.choose, 0);
    const filled = required.reduce((sum, choice) => sum + getClassChoiceSlots(choice).filter((value) => isChoiceSlotComplete(choice, value)).length, 0);

    classChoicesStatus.classList.toggle('text-danger', filled < total);
    if (total === 0) {
        classChoicesStatus.textContent = '';
    } else if (filled === total) {
        classChoicesStatus.textContent = `Elecciones de clase completadas: ${filled} de ${total}.`;
    } else {
        classChoicesStatus.textContent = `Faltan ${total - filled} elecciones de clase por completar (${filled} de ${total}).`;
    }
};

const renderClassChoices = () => {
    updateSkills();
    const visibleChoices = getClassChoiceList().filter(isClassChoiceVisible);
    sanitizeClassChoices(visibleChoices);

    const isExpertiseChoice = (choice) => choice.selection === 'skillExpertise' || (choice.selection === 'skill' && choice.id === 'expertise');
    expertiseSkills = new Set(visibleChoices
        .filter(isExpertiseChoice)
        .flatMap((choice) => getClassChoiceSlots(choice))
        .filter(Boolean));
    updateSkills();

    // Las elecciones de dote desde el nivel 3 van debajo del campo de subclase; la experiencia va debajo de las habilidades; el resto va con las elecciones de clase
    const isFeatChoice = (choice) => choice.selection === 'feat' || (choice.options ?? []).some((option) => option.selection === 'feat');
    const isAfterSubclass = (choice) => isFeatChoice(choice) && choice.featureLevel >= 3;
    featChoicesAfter.replaceChildren(...visibleChoices.filter(isAfterSubclass).map(createClassChoiceSection));
    expertiseChoicesAfter.replaceChildren(...visibleChoices.filter(isExpertiseChoice).map(createClassChoiceSection));
    classChoicesList.replaceChildren(...visibleChoices.filter((choice) => !isAfterSubclass(choice) && !isExpertiseChoice(choice)).map(createClassChoiceSection));
    updateClassChoicesStatus(visibleChoices);
    // Las dotes elegidas (p. ej. Defensa) pueden cambiar la CA y la iniciativa
    renderStatBoxes();
};
// Elecciones de clase

// Especie
const speciesSelect = document.getElementById('species-select');
const speciesChoicesList = document.getElementById('species-choices');
const speciesAbilityChoicesList = document.getElementById('species-ability-choices');
const speciesDetails = document.getElementById('species-details');
let speciesList = [];
let speciesId = '';
let speciesChoiceState = {};

const SPECIES_CHOICE_LABELS = {
    size: 'Tamaño',
    celestialRevelation: 'Revelación celestial',
    draconicAncestry: 'Linaje dracónico',
    breathShape: 'Forma del aliento',
    elvenLineage: 'Linaje élfico',
    spellcastingAbility: 'Aptitud mágica',
    keenSenses: 'Sentidos agudos',
    gnomishLineage: 'Linaje gnómico',
    giantAncestry: 'Ascendencia gigante',
    fiendishLegacy: 'Legado infernal',
    skillProficiency: 'Habilidad',
    skillProficiencies: 'Habilidades',
    originFeat: 'Dote de origen',
    abilityIncrease: 'Aumento de característica',
};

const getSpeciesAbilityBonuses = () => {
    const bonuses = Object.fromEntries(Object.keys(characteristics).map((key) => [key, 0]));
    const species = getSpeciesConfig();
    if (!species) return bonuses;
    Object.entries(species.abilityBonuses ?? {}).forEach(([key, amount]) => { bonuses[key] += amount; });
    (species.choices ?? []).filter((choice) => choice.abilityIncrease).forEach((choice) => {
        getSpeciesChoiceValues(choice).forEach((key) => { if (key) bonuses[key] += choice.abilityIncrease; });
    });
    return bonuses;
};

// Característica final = base editable + bonificadores de especie y trasfondo (Point buy y Roleado solo editan la base)
const getAbilityScore = (key) => addBackgroundBonus(
    characteristics[key] + getSpeciesAbilityBonuses()[key],
    getBackgroundAbilityBonuses(getBackgroundConfig(), backgroundChoices)[key],
);

const getSpeciesConfig = () => speciesList.find((species) => species.id === speciesId) ?? null;

// Opciones de una elección: lista fija del JSON, habilidades o catálogo de choiceCatalogs.json
const getSpeciesChoiceOptions = (choice) => {
    if (choice.options) return choice.options.map((option) => ({ id: option, name: abilityNames[option] ?? option }));
    if (choice.catalog === 'skills') return Object.entries(skills).map(([id, skill]) => ({ id, name: skill.name }));
    return getCatalogItems(choice.catalog).map((item) => ({ id: item.id, name: item.name }));
};

// Descarta valores que ya no existen en las opciones de la elección; una dote de origen guarda sus picks tras ":"
const getSpeciesChoiceValues = (choice) => {
    const optionIds = getSpeciesChoiceOptions(choice).map((option) => option.id);
    const values = speciesChoiceState[choice.id] ?? [];
    return Array.from({ length: choice.choose }, (_, index) => (optionIds.includes(getChoiceOptionId(values[index])) ? values[index] : ''));
};

const ORIGIN_OPTION_NAMES = {
    cleric: 'Clérigo',
    druid: 'Druida',
    wizard: 'Mago',
    intelligence: 'Inteligencia',
    wisdom: 'Sabiduría',
    charisma: 'Carisma',
};

const getOriginSubChoiceLabel = (subChoice) => {
    if (subChoice.type === 'spellList') return 'Lista de conjuros';
    if (subChoice.type === 'spell') return subChoice.level === 0 ? 'Truco' : `Conjuro de nivel ${subChoice.level}`;
    if (subChoice.type === 'ability') return 'Aptitud mágica';
    if (subChoice.type === 'tool') return subChoice.catalog === 'musicalInstruments' ? 'Instrumento musical' : 'Herramienta de artesano';
    return 'Habilidad o herramienta';
};

// Una lista de picks por sub-elección de la dote (Magic Initiate tiene cuatro), leídas del valor "featId:pick1,pick2,..."
const getOriginFeatPicks = (item, value) => {
    const flat = getChoiceFeatId(value).split(',');
    let offset = 0;
    return (item.choices ?? []).map((subChoice) => {
        const picks = Array.from({ length: subChoice.choose }, (_, i) => flat[offset + i] ?? '');
        offset += subChoice.choose;
        return picks;
    });
};

// Opciones válidas para una sub-elección; los conjuros dependen de la lista elegida en la dote
const getOriginSubChoicePool = (item, subChoice, picksBySub) => {
    if (subChoice.type === 'spellList' || subChoice.type === 'ability') {
        return subChoice.options.map((id) => ({ id, name: ORIGIN_OPTION_NAMES[id] ?? id }));
    }
    if (subChoice.type === 'spell') {
        const listIndex = item.choices.findIndex((choice) => choice.type === 'spellList');
        const listId = picksBySub[listIndex]?.[0];
        return (spellcastingData.spells ?? [])
            .filter((spell) => spell.level === subChoice.level && spell.classes?.includes(listId))
            .map((spell) => ({ id: spell.id, name: spell.name }));
    }
    if (subChoice.type === 'tool') return getCatalogItems(subChoice.catalog);
    if (subChoice.type === 'proficiency') {
        return [
            ...Object.entries(skills).map(([id, skill]) => ({ id, name: skill.name })),
            ...getCatalogItems('artisanTools'),
            ...getCatalogItems('musicalInstruments'),
        ];
    }
    return [];
};

const isOriginFeatComplete = (item, value) => {
    const picksBySub = getOriginFeatPicks(item, value);
    return (item.choices ?? []).every((subChoice, index) => {
        const picks = picksBySub[index];
        const pool = getOriginSubChoicePool(item, subChoice, picksBySub);
        return picks.every((pick) => pool.some((entry) => entry.id === pick)) && new Set(picks).size === picks.length;
    });
};

// Una elección de catálogo sin sub-elecciones (skills, feats simples) está completa al tener valor
const isSpeciesChoiceValueComplete = (choice, value) => {
    if (!value) return false;
    const item = getCatalogItem(choice.catalog, getChoiceOptionId(value));
    return item?.choices ? isOriginFeatComplete(item, value) : true;
};

const isSpeciesChoiceComplete = (choice) => getSpeciesChoiceValues(choice).every((value) => isSpeciesChoiceValueComplete(choice, value));

// Habilidades que otorga la especie: fijas (Menacing) o elegidas en sus elecciones
const SPECIES_FIXED_SKILLS = { 'half-orc': ['intimidation'] };
const SPECIES_SKILL_CHOICES = ['skillProficiency', 'skillProficiencies', 'keenSenses'];

// Dotes de origen elegidas en la especie y la que otorga el trasfondo, con sus picks
const getOriginEntries = () => {
    const speciesEntries = (getSpeciesConfig()?.choices ?? [])
        .filter((choice) => choice.id === 'originFeat')
        .flatMap((choice) => getSpeciesChoiceValues(choice).map((value) => ({ value, source: 'species' })));
    const backgroundValue = getBackgroundFeatValue(getBackgroundConfig(), backgroundChoices, getOriginFeat);
    return [...speciesEntries, { value: backgroundValue, source: 'background' }]
        .map((entry) => ({ ...entry, item: getOriginFeat(getChoiceOptionId(entry.value)) }))
        .filter((entry) => entry.item);
};

// Picks de un tipo ("spell", "proficiency") de las dotes de origen elegidas; las sub-elecciones se leen de choiceCatalogs.json
const getOriginPicks = (type) => getOriginEntries()
    .flatMap(({ item, value }) => {
        if (!item.choices) return [];
        const picksBySub = getOriginFeatPicks(item, value);
        return item.choices.flatMap((subChoice, subIndex) => (subChoice.type === type ? picksBySub[subIndex] : []));
    })
    .filter(Boolean);

// Habilidad de lanzamiento de cada conjuro concedido por una dote de origen (Magic Initiate)
const ORIGIN_ABILITY_KEYS = { intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const getOriginSpellAbilities = () => new Map(getOriginEntries()
    .flatMap(({ item, value }) => {
        if (!item.choices) return [];
        const picksBySub = getOriginFeatPicks(item, value);
        const abilityIndex = item.choices.findIndex((sub) => sub.type === 'ability');
        const ability = ORIGIN_ABILITY_KEYS[picksBySub[abilityIndex]?.[0]];
        if (!ability) return [];
        return item.choices.flatMap((sub, subIndex) => (sub.type === 'spell' ? picksBySub[subIndex] : []))
            .filter(Boolean)
            .map((spellId) => [spellId, ability]);
    }));

const getOriginItems = () => getOriginEntries().map((entry) => entry.item);

const getGrantedSkillIds = () => {
    const species = getSpeciesConfig();
    const chosen = (species?.choices ?? [])
        .filter((choice) => SPECIES_SKILL_CHOICES.includes(choice.id))
        .flatMap((choice) => getSpeciesChoiceValues(choice))
        // Keen Senses usa nombres en inglés ("Insight"); los ids de skills.json empiezan en minúscula
        .map((value) => value && value[0].toLowerCase() + value.slice(1));
    return new Set([
        ...(SPECIES_FIXED_SKILLS[species?.id] ?? []),
        ...chosen,
        ...getOriginPicks('proficiency'),
        ...getBackgroundSkills(getBackgroundConfig(), backgroundChoices),
    ].filter((id) => skills[id]));
};

// Las dotes no repetibles ya tomadas por el trasfondo o la especie no se pueden elegir de nuevo
const getTakenOriginFeatIds = (source) => new Set(getOriginEntries()
    .filter((entry) => entry.source === source && !entry.item.repeatable)
    .map((entry) => entry.item.id));

// Descripción y sub-elecciones de una dote de origen (Magic Initiate, Crafter, Skilled...).
// Las picks fijadas en `preset` no se muestran
const createOriginFeatDetails = (item, value, idPrefix, onChange, preset = {}) => {
    const paragraph = document.createElement('p');
    // Modo juego: la descripción y las sub-elecciones quedan ocultas; la dote aparece en la lista de rasgos
    paragraph.classList.add('small', 'mt-2', 'mb-2');
    paragraph.textContent = item.description;
    if (!item.choices?.length) return [paragraph];

    const picksBySub = getOriginFeatPicks(item, value);
    const subChoiceList = document.createElement('div');
    subChoiceList.classList.add('ms-4');
    item.choices.forEach((subChoice, subIndex) => {
        if (preset[subChoice.id]) return;
        const pool = getOriginSubChoicePool(item, subChoice, picksBySub);
        picksBySub[subIndex].forEach((pick, pickIndex) => {
            const taken = picksBySub[subIndex].filter((id, i) => i !== pickIndex && id);
            const selectId = `${idPrefix}-${subChoice.id}-${pickIndex}`;
            const baseLabel = getOriginSubChoiceLabel(subChoice);

            const label = document.createElement('label');
            label.htmlFor = selectId;
            label.classList.add('form-label');
            label.textContent = subChoice.choose > 1 ? `${baseLabel} ${pickIndex + 1}` : baseLabel;

            const select = document.createElement('select');
            select.id = selectId;
            select.classList.add('form-select', 'mb-2');
            select.append(new Option('-- Seleccionar --', ''));
            const describe = (entry) => (subChoice.type === 'spell' ? spellsById[entry?.id]?.description : undefined);
            pool
                .filter((entry) => !taken.includes(entry.id))
                .forEach((entry) => select.append(createOption(entry.name, entry.id, describe(entry))));
            select.value = pick;
            select.addEventListener('change', () => {
                const next = picksBySub.map((picks) => [...picks]);
                next[subIndex][pickIndex] = select.value;
                onChange(buildOptionValue(item.id, next.flat()));
            });

            subChoiceList.append(label, ...createSelectedInfo(describe({ id: pick })), select);
        });
    });
    return [paragraph, subChoiceList];
};

const createSpeciesChoiceSelect = (choice, index, values) => {
    const selectId = `species-choice-${choice.id}-${index}`;

    const label = document.createElement('label');
    label.htmlFor = selectId;
    label.classList.add('form-label');
    label.textContent = SPECIES_CHOICE_LABELS[choice.id] ?? choice.id;

    const taken = choice.unique ? values.filter((value, i) => i !== index && value) : [];
    const select = document.createElement('select');
    select.id = selectId;
    select.classList.add('form-select', 'mb-2');
    select.append(new Option('-- Seleccionar --', ''));
    const takenByBackground = choice.id === 'originFeat' ? getTakenOriginFeatIds('background') : new Set();
    getSpeciesChoiceOptions(choice)
        .filter((option) => !taken.includes(option.id))
        .forEach((option) => {
            const element = new Option(option.name, option.id);
            element.disabled = takenByBackground.has(option.id) && option.id !== getChoiceOptionId(values[index]);
            select.append(element);
        });
    select.value = getChoiceOptionId(values[index]);
    select.addEventListener('change', () => {
        const next = [...values];
        next[index] = select.value;
        speciesChoiceState[choice.id] = next;
        renderSpecies();
        renderClassChoices();
        updateCharList();
    });

    const item = choice.catalog ? getCatalogItem(choice.catalog, getChoiceOptionId(values[index])) : null;
    const details = item ? createOriginFeatDetails(item, values[index], selectId, (value) => {
        const next = [...values];
        next[index] = value;
        speciesChoiceState[choice.id] = next;
        renderSpecies();
        renderClassChoices();
        updateCharList();
    }) : [];
    return [label, select, ...details];
};

const createSpeciesChoice = (choice) => {
    if (!getSpeciesChoiceOptions(choice).length) {
        return [createMessage(`Sin opciones disponibles para ${SPECIES_CHOICE_LABELS[choice.id] ?? choice.id}.`)];
    }
    const values = getSpeciesChoiceValues(choice);
    return values.flatMap((_, index) => createSpeciesChoiceSelect(choice, index, values));
};

// Los rasgos de especie se muestran junto a los de clase, solo cuando todas las elecciones de la especie están completas
const getSpeciesFeatures = () => {
    const species = getSpeciesConfig();
    if (!species || !(species.choices ?? []).every(isSpeciesChoiceComplete)) return [];
    const speciesFeats = species.feats.map((feat) => {
        const separator = feat.indexOf(':');
        return {
            name: feat.slice(0, separator),
            description: feat.slice(separator + 1).trim(),
            subtitle: `Especie · ${species.name}`,
        };
    });
    const originFeats = getOriginEntries()
        .filter((entry) => entry.source === 'species')
        .map(({ item }) => ({
            name: item.name,
            description: item.description,
            subtitle: `Dote de origen · ${species.name}`,
        }));
    return [...speciesFeats, ...originFeats];
};

// Solo se muestra cuando todas las elecciones de la especie están completas
const renderSpeciesDetails = (species) => {
    speciesDetails.replaceChildren();
    const choices = species?.choices ?? [];
    if (!species || !choices.every(isSpeciesChoiceComplete)) return;

    const sizeChoice = choices.find((choice) => choice.id === 'size');
    const chosenSize = sizeChoice ? getSpeciesChoiceValues(sizeChoice)[0] : '';
    const size = chosenSize || (Array.isArray(species.size) ? species.size.join(' / ') : species.size);

    const title = document.createElement('h3');
    title.classList.add('h5');
    title.append(`${species.name} `);
    if (species.sourceEdition === '2014') {
        const edition = document.createElement('em');
        edition.textContent = '(2014)';
        title.append(edition);
    }

    const info = document.createElement('ul');
    info.append(
        createInfoItem('Tamaño', size),
        createInfoItem('Tipo', species.creatureType),
    );

    const description = document.createElement('p');
    description.classList.add('text-body-secondary', 'small');
    description.textContent = species.description;

    speciesDetails.append(title, info, description);
};

const renderSpecies = () => {
    renderBackground();
    const species = getSpeciesConfig();
    const choices = species?.choices ?? [];
    // Las habilidades de especie van en Habilidades y el aumento de características bajo la distribución
    const isSkillChoice = (choice) => SPECIES_SKILL_CHOICES.includes(choice.id);
    speciesChoicesList.replaceChildren(...choices
        .filter((choice) => !isSkillChoice(choice) && !choice.abilityIncrease)
        .flatMap(createSpeciesChoice));
    speciesAbilityChoicesList.replaceChildren(...choices.filter((choice) => choice.abilityIncrease).flatMap(createSpeciesChoice));
    renderSpeciesDetails(species);
    renderFeatures();
    updateSkills();
    renderSpells();
    renderStatBoxes();
};

const populateSpeciesOptions = () => {
    speciesSelect.append(new Option('-- Seleccionar especie --', ''));
    speciesList.forEach((species) => {
        const name = species.sourceEdition === '2014' ? `${species.name} (2014)` : species.name;
        speciesSelect.append(new Option(name, species.id));
    });
};

speciesSelect.addEventListener('change', () => {
    speciesId = speciesSelect.value;
    speciesChoiceState = {};
    // Una habilidad fija de la especie libera el hueco que ocupaba en Custom Background
    (SPECIES_FIXED_SKILLS[speciesId] ?? []).forEach(releaseBackgroundSkill);
    renderSpecies();
    renderClassChoices();
    updateCharList();
});

// Trasfondo
const backgroundSelect = document.getElementById('background-select');
const backgroundChoicesList = document.getElementById('background-choices');
const backgroundAbilityList = document.getElementById('background-ability-choices');
const backgroundDetails = document.getElementById('background-details');
let backgroundList = [];
let backgroundId = '';
// Forma: { asiMode, plus2, plus1, feat, skills, tool }, cada uno como lista de textos
let backgroundChoices = {};

const getBackgroundConfig = () => backgroundList.find((background) => background.id === backgroundId) ?? null;
const getOriginFeat = (featId) => getCatalogItem('humanOriginFeat', featId);

const getToolName = (toolId) => TOOL_CATALOGS.flatMap(getCatalogItems).find((tool) => tool.id === toolId)?.name ?? '';

const getFeatDisplayName = (item, background) => {
    const spellList = background.feat?.preset?.spellList;
    return spellList ? `${item.name} (${ORIGIN_OPTION_NAMES[spellList]})` : item.name;
};

const getBackgroundFeatures = () => {
    const background = getBackgroundConfig();
    if (!background) return [];
    const toolName = getToolName(getBackgroundToolId(background, backgroundChoices)) || 'sin elegir';
    const features = [{
        name: background.name,
        subtitle: 'Trasfondo',
        description: `Herramienta: ${toolName}. Equipo: ${background.equipment}.`,
    }];
    const feat = getOriginEntries().find((entry) => entry.source === 'background')?.item;
    if (feat) {
        features.push({
            name: getFeatDisplayName(feat, background),
            subtitle: `Dote de origen · ${background.name}`,
            description: feat.description,
        });
    }
    return features;
};

const setBackgroundChoice = (key, value) => {
    backgroundChoices[key] = value;
    renderSpecies();
    renderClassChoices();
    updateCharList();
};

const createLabeledSelect = (id, labelText, options, value, onChange) => {
    const wrapper = document.createElement('div');
    wrapper.classList.add('col-12', 'col-md-4');

    const label = document.createElement('label');
    label.htmlFor = id;
    label.classList.add('form-label');
    label.textContent = labelText;

    const select = document.createElement('select');
    select.id = id;
    select.classList.add('form-select');
    options.forEach(([optionValue, text, disabled]) => {
        const option = new Option(text, optionValue);
        option.disabled = Boolean(disabled);
        select.append(option);
    });
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));

    wrapper.append(label, select);
    return wrapper;
};

// Dote (y sus picks) y herramienta del trasfondo
const createBackgroundChoices = (background) => {
    const elements = [];
    const value = getBackgroundFeatValue(background, backgroundChoices, getOriginFeat);
    if (background.custom) {
        const takenBySpecies = getTakenOriginFeatIds('species');
        const options = [['', '-- Seleccionar --'], ...getCatalogItems('humanOriginFeat')
            .map((item) => [item.id, item.name, takenBySpecies.has(item.id)])];
        const row = document.createElement('div');
        row.classList.add('row', 'g-2');
        row.append(createLabeledSelect('background-feat', 'Dote de origen', options, getChoiceOptionId(value),
            (featId) => setBackgroundChoice('feat', featId ? [featId] : [])));
        elements.push(row);
    }
    const item = getOriginFeat(getChoiceOptionId(value));
    if (item) {
        if (!item.repeatable && getTakenOriginFeatIds('species').has(item.id)) {
            elements.push(createMessage(`Tu especie ya otorga ${item.name}: elegí otra dote de origen en la especie.`));
        }
        elements.push(...createOriginFeatDetails(item, value, 'background-feat',
            (next) => setBackgroundChoice('feat', [next]), background.feat?.preset));
    }
    if (!background.tool.id) {
        const options = [['', '-- Seleccionar --'], ...background.tool.catalogs.flatMap(getCatalogItems)
            .map((tool) => [tool.id, tool.name])];
        const row = document.createElement('div');
        row.classList.add('row', 'g-2', 'mt-1');
        row.append(createLabeledSelect('background-tool', 'Herramienta', options,
            getBackgroundToolId(background, backgroundChoices),
            (toolId) => setBackgroundChoice('tool', toolId ? [toolId] : [])));
        elements.push(row);
    }
    return elements;
};

// Selectores para repartir el aumento de características; van bajo la distribución, como el de especie
const createBackgroundAbilityChoices = (background) => {
    const title = document.createElement('h3');
    title.classList.add('h6');
    title.textContent = `Aumento de características (${background.name})`;

    const row = document.createElement('div');
    row.classList.add('row', 'g-2');
    const pool = getBackgroundAbilityPool(background);
    const mode = getBackgroundAsiMode(background, backgroundChoices);
    if (!background.custom) {
        row.append(createLabeledSelect('background-asi-mode', 'Reparto', [['2-1', '+2 y +1'], ['1-1-1', '+1 a las tres']],
            mode, (value) => setBackgroundChoice('asiMode', [value])));
    }
    if (mode === '2-1') {
        [['plus2', '+2', 'plus1'], ['plus1', '+1', 'plus2']].forEach(([key, labelText, otherKey]) => {
            const other = backgroundChoices[otherKey]?.[0];
            const options = [['', '-- Seleccionar --'], ...pool.map((id) => [id, abilityNames[id], id === other])];
            row.append(createLabeledSelect(`background-${key}`, labelText, options, backgroundChoices[key]?.[0] ?? '',
                (value) => setBackgroundChoice(key, value ? [value] : [])));
        });
    } else {
        const summary = document.createElement('p');
        summary.classList.add('col-12', 'm-0', 'small');
        summary.textContent = pool.map((id) => `+1 ${abilityNames[id]}`).join(' · ');
        row.append(summary);
    }

    const wrapper = document.createElement('div');
    wrapper.append(title, row);
    return wrapper;
};

const createBackgroundDetails = (background) => {
    const info = document.createElement('ul');
    const abilities = background.custom
        ? '+2 y +1 a dos características a elección'
        : background.abilityScores.map((id) => abilityNames[id]).join(', ');
    const feat = getOriginEntries().find((entry) => entry.source === 'background')?.item;
    const skillNames = background.custom
        ? `${background.skillChoices} a elección (en Habilidades)`
        : background.skills.map((id) => skills[id].name).join(', ');
    info.append(
        createInfoItem('Puntuaciones', abilities),
        createInfoItem('Dote', feat ? getFeatDisplayName(feat, background) : 'A elección'),
        createInfoItem('Habilidades', skillNames),
        createInfoItem('Herramienta', getToolName(getBackgroundToolId(background, backgroundChoices)) || 'A elección'),
        createInfoItem('Equipo', background.equipment),
    );
    return [info];
};

const renderBackground = () => {
    const background = getBackgroundConfig();
    backgroundChoicesList.replaceChildren(...(background ? createBackgroundChoices(background) : []));
    backgroundAbilityList.replaceChildren(...(background ? [createBackgroundAbilityChoices(background)] : []));
    backgroundDetails.replaceChildren(...(background ? createBackgroundDetails(background) : []));
};

const populateBackgroundOptions = () => {
    backgroundSelect.append(new Option('-- Seleccionar trasfondo --', ''));
    backgroundList.forEach((background) => backgroundSelect.append(new Option(background.name, background.id)));
};

backgroundSelect.addEventListener('change', () => {
    backgroundId = backgroundSelect.value;
    backgroundChoices = {};
    // Si la especie ya usaba un hueco en una habilidad que ahora da el trasfondo, se libera
    getBackgroundSkills(getBackgroundConfig(), backgroundChoices).forEach(releaseSpeciesSkill);
    renderSpecies();
    renderClassChoices();
    updateCharList();
});

// Inventario
const SUGGESTION_LIMIT = 10;
const inventorySearch = document.getElementById('inventory-search');
const inventorySuggestions = document.getElementById('inventory-suggestions');
const inventoryList = document.getElementById('inventory-list');
let weaponsById = {};
let weaponMasteries = {};
let inventory = [];

const isWeaponProficient = (weapon) => {
    // El golpe sin armas no requiere competencia
    if (weapon.category === 'unarmed') return true;
    const weaponProficiencies = classes[classSelect.value]?.proficiencies?.weapons ?? [];
    return [weapon.id, weapon.category, weapon.type].some((key) => weaponProficiencies.includes(key));
};

const getProficientWeaponIds = () => new Set(Object.values(weaponsById)
    .filter(isWeaponProficient)
    .map((weapon) => weapon.id));

// Las armas con competencia van primero; dentro de cada grupo, orden alfabético
const getWeaponSuggestions = (query) => {
    const proficient = getProficientWeaponIds();
    const search = query.trim().toLowerCase();
    return Object.values(weaponsById)
        .filter((weapon) => weapon.name.toLowerCase().includes(search))
        .sort((a, b) => Number(proficient.has(b.id)) - Number(proficient.has(a.id))
            || a.name.localeCompare(b.name, 'es'));
};

const hideSuggestions = () => inventorySuggestions.classList.add('d-none');

const renderSuggestions = () => {
    const proficient = getProficientWeaponIds();
    const suggestions = getWeaponSuggestions(inventorySearch.value).slice(0, SUGGESTION_LIMIT);

    inventorySuggestions.replaceChildren(...suggestions.map((weapon) => {
        const option = document.createElement('li');
        option.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center';
        option.textContent = weapon.name;

        if (proficient.has(weapon.id)) {
            const badge = document.createElement('span');
            badge.className = 'badge text-bg-success';
            badge.textContent = 'Competencia';
            option.append(badge);
        }

        // mousedown con preventDefault evita que el input pierda el foco antes de añadir el arma
        option.addEventListener('mousedown', (event) => {
            event.preventDefault();
            addWeaponToInventory(weapon.id);
        });
        return option;
    }));
    inventorySuggestions.classList.toggle('d-none', suggestions.length === 0);
};

const addWeaponToInventory = (id) => {
    inventory.push(id);
    inventorySearch.value = '';
    hideSuggestions();
    renderInventory();
    saveCharacter();
};

const removeWeaponFromInventory = (index) => {
    inventory.splice(index, 1);
    renderInventory();
    saveCharacter();
};

// Con Finesse se usa la característica principal de la clase si es Fuerza o Destreza (si son dos, la de mayor modificador)
const getWeaponAttackKey = (weapon) => {
    const defaultKey = weapon.attackAbility.default.toLowerCase();
    if (!weapon.properties?.includes('finesse')) return defaultKey;
    const finesseKeys = (classes[classSelect.value]?.primaryAbility ?? []).filter((key) => key === 'str' || key === 'dex');
    if (!finesseKeys.length) return defaultKey;
    return finesseKeys.reduce((best, key) => (calculateMod(getAbilityScore(key)) > calculateMod(getAbilityScore(best)) ? key : best));
};

const getWeaponRolls = (weapon) => {
    const attackKey = getWeaponAttackKey(weapon);
    const damageKey = weapon.damageAbility === 'sameAsAttackAbility' ? attackKey : weapon.damageAbility.toLowerCase();
    const taken = getTakenFeatIds();
    const archeryBonus = weapon.type === 'ranged' && taken.has('archery') ? 2 : 0;
    const attackBonus = (isWeaponProficient(weapon) ? pb : 0) + archeryBonus;
    return {
        attackMod: formatMod(calculateMod(getAbilityScore(attackKey)) + attackBonus),
        damageMod: formatMod(calculateMod(getAbilityScore(damageKey))),
    };
};

const createInventoryRow = (weapon, index) => {
    const { attackMod, damageMod } = getWeaponRolls(weapon);

    const row = document.createElement('tr');
    // Texto en ámbar si la clase tiene competencia con el arma (el botón Quitar mantiene su color)
    row.classList.toggle('inventory-proficient', isWeaponProficient(weapon));

    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.textContent = weapon.name;
    nameCell.append(name);

    const removeCell = document.createElement('td');
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'btn btn-outline-danger btn-sm';
    removeButton.textContent = 'Quitar';
    removeButton.addEventListener('click', () => removeWeaponFromInventory(index));
    removeCell.append(removeButton);

    const categoryText = document.createElement('em');
    categoryText.textContent = `${weapon.category}, ${weapon.type}`;
    const categoryCell = createCell(categoryText);

    const attackCell = createCell(attackMod);

    // Tavern Brawler: el golpe sin armas hace 1d4
    const dice = weapon.id === 'unarmed-strike' && getTakenFeatIds().has('tavern-brawler') ? '1d4' : weapon.damage.dice;
    const damageDice = document.createElement('strong');
    damageDice.textContent = `${dice} ${damageMod}`;
    const damageCell = createCell(damageDice, ` (${weapon.damage.type})`);

    row.append(nameCell, categoryCell, attackCell, damageCell, removeCell);
    return row;
};

const createCell = (...content) => {
    const cell = document.createElement('td');
    const paragraph = document.createElement('p');
    paragraph.className = 'mb-0';
    paragraph.append(...content);
    cell.append(paragraph);
    return cell;
};

const renderInventory = () => {
    inventoryList.replaceChildren(...inventory.map((id, index) => createInventoryRow(weaponsById[id], index)));
};

// Clase de armadura: armadura equipada (con límite de Destreza) o sin armadura, más escudo
const getArmorClass = () => {
    const dex = calculateMod(getAbilityScore('dex'));
    const armor = armorById[armorId];
    const shieldBonus = shieldEquipped ? armorData.shield.bonus : 0;
    if (armor) {
        const dexBonus = armor.dexCap === null ? dex : Math.min(dex, armor.dexCap);
        const defenseBonus = getTakenFeatIds().has('defense') ? 1 : 0;
        return armor.baseAC + dexBonus + shieldBonus + defenseBonus;
    }
    const unarmored = armorData.unarmoredDefense[classSelect.value];
    const unarmoredApplies = unarmored && !(unarmored.noShield && shieldEquipped);
    const bonus = unarmoredApplies ? calculateMod(getAbilityScore(unarmored.ability)) : 0;
    // Resiliencia dracónica: CA base 13 sin armadura
    const baseAC = hasSubclassFeature('draconicResilience') ? 13 : 10;
    return baseAC + dex + bonus + shieldBonus;
};

// Dados de golpe medios: nivel 1 = dado máximo, después (dado / 2 + 1) por nivel; más CON y bonos por nivel
const HP_PER_LEVEL_BONUS = { tough: 2, dwarf: 1 };
const getHpPerLevelBonus = () => {
    const toughBonus = getOriginItems().some((item) => item.id === 'tough') ? HP_PER_LEVEL_BONUS.tough : 0;
    const dwarfBonus = speciesId === 'dwarf' ? HP_PER_LEVEL_BONUS.dwarf : 0;
    return toughBonus + dwarfBonus;
};

const getAverageHp = () => {
    const hitDie = classes[classSelect.value]?.hitDice;
    if (!hitDie) return null;
    const con = calculateMod(getAbilityScore('con'));
    const bonus = getHpPerLevelBonus();
    const averagePerLevel = Math.floor(hitDie / 2) + 1 + con + bonus;
    // Resiliencia dracónica: +1 PV por cada nivel de hechicero
    const draconicBonus = hasSubclassFeature('draconicResilience') ? level : 0;
    return hitDie + con + bonus + (level - 1) * averagePerLevel + draconicBonus;
};

const getSpeedBonus = () => {
    const armor = armorById[armorId];
    const unarmoredMovement = hasClassFeature('Unarmored Movement') && !armor && !shieldEquipped ? getUnarmoredMovementBonus() : 0;
    const fastMovement = hasClassFeature('Fast Movement') && armor?.category !== 'heavy' ? FAST_MOVEMENT_BONUS : 0;
    return unarmoredMovement + fastMovement;
};

const renderStatBoxes = () => {
    const baseSpeed = getSpeciesConfig()?.speed?.walk;
    const speed = baseSpeed ? baseSpeed + getSpeedBonus() : null;
    const hp = rolledHp ?? getAverageHp();
    hpRolledInput.placeholder = getAverageHp() ?? '';
    const initiativeBonus = getTakenFeatIds().has('alert') ? pb : 0;
    initContainer.replaceChildren(createStatBox(formatMod(calculateMod(getAbilityScore('dex')) + initiativeBonus), 'Initiative', { valueClass: 'fs-5', bordered: false }));
    pbContainer.replaceChildren(createStatBox(formatMod(pb), 'Proficiency Bonus', { valueClass: 'fs-5', proficient: true, bordered: false }));
    speedContainer.replaceChildren(createStatBox(speed ? `${speed} ft.` : '—', 'Speed', { valueClass: 'fs-5', bordered: false }));
    acContainer.replaceChildren(createStatBox(getArmorClass(), 'Armor Class', { valueClass: 'fs-5', accent: 'info' }));
    hpContainer.replaceChildren(createStatBox(hp ?? '—', 'Hit Points', { valueClass: 'fs-5', accent: 'danger' }));
};

inventorySearch.addEventListener('focus', renderSuggestions);
inventorySearch.addEventListener('input', renderSuggestions);
inventorySearch.addEventListener('blur', hideSuggestions);

hpRolledInput.addEventListener('input', () => {
    const value = hpRolledInput.valueAsNumber;
    rolledHp = Number.isInteger(value) && value >= 1 ? value : null;
    updateCharList();
});

armorSelect.addEventListener('change', () => {
    armorId = armorSelect.value;
    updateCharList();
});

shieldToggle.addEventListener('change', () => {
    shieldEquipped = shieldToggle.checked;
    updateCharList();
});

// Conjuros
const spellSearch = document.getElementById('spell-search');
const spellSuggestions = document.getElementById('spell-suggestions');
const spellList = document.getElementById('spell-list');
const spellLimitsStatus = document.getElementById('spell-limits-status');
const spellsSection = document.getElementById('spells-section');
let spellsById = {};
let preparedSpells = [];

// Semilanzadores (paladín, explorador): el nivel de conjuro máximo es el de su espacio más alto
// Medio lanzador: tabla multiclase del Manual del Jugador 2024 (p. 47)
// Pacto (brujo): espacios de conjuro de hasta nivel 5, a razón de un nivel por cada dos del personaje
const getMaxSpellLevel = (progression) => {
    if (progression.spellLevelRule === 'halfCaster') return Math.min(5, Math.floor((level + 3) / 4));
    if (progression.spellLevelRule === 'pactMagic') return Math.min(5, Math.ceil(level / 2));
    return Math.min(9, Math.ceil(level / 2));
};

const getSpellLimits = () => {
    const progression = spellProgression.classes?.[classSelect.value];
    const row = progression?.levels.find((entry) => entry.level === level);
    return progression && row
        ? { ...row, limitKind: progression.limitKind, maxSpellLevel: getMaxSpellLevel(progression) }
        : null;
};

// Los trucos concedidos por elecciones de clase no cuentan para el límite ni se pueden añadir de nuevo
const getGrantedSpellIds = () => new Set([...getOriginPicks('spell'), ...getClassGrantedSpellIds()]);

const getClassGrantedSpellIds = () => new Set(getClassChoiceList()
    .filter(isClassChoiceVisible)
    .flatMap((choice) => getClassChoiceSlots(choice).flatMap((value) => {
        const option = getChoiceOption(choice, getChoiceOptionId(value));
        if (!option || !(option.selection === 'spells' || option.grants?.extraCantrips)) return [];
        return getOptionPicks(value, getOptionPickCount(option));
    }))
    .filter(Boolean));

const getClassSpells = () => Object.values(spellsById)
    .filter((spell) => spell.classes?.includes(classSelect.value));

const getPreparedSpellCounts = () => {
    const chosen = preparedSpells.map((id) => spellsById[id]);
    const cantrips = chosen.filter((spell) => spell.level === 0).length;
    return { cantrips, leveled: chosen.length - cantrips };
};

const canAddSpell = (spell, limits, counts) => {
    if (preparedSpells.includes(spell.id) || getGrantedSpellIds().has(spell.id)) return false;
    if (spell.level === 0) return counts.cantrips < limits.cantrips;
    return spell.level <= limits.maxSpellLevel && counts.leveled < limits.limit;
};

const hideSpellSuggestions = () => spellSuggestions.classList.add('d-none');

const renderSpellSuggestions = () => {
    const limits = getSpellLimits();
    if (!limits) {
        hideSpellSuggestions();
        return;
    }

    const counts = getPreparedSpellCounts();
    const search = spellSearch.value.trim().toLowerCase();
    const suggestions = getClassSpells()
        .filter((spell) => spell.name.toLowerCase().includes(search) && canAddSpell(spell, limits, counts))
        .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'))
        .slice(0, SUGGESTION_LIMIT);

    spellSuggestions.replaceChildren(...suggestions.map((spell) => {
        const option = document.createElement('li');
        option.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center';
        const name = document.createElement('span');
        name.textContent = spell.name;
        name.append(createInfoIcon(spell.description));
        option.append(name);

        const badge = document.createElement('span');
        badge.className = 'badge text-bg-secondary';
        badge.textContent = spell.level === 0 ? 'Truco' : `Nivel ${spell.level}`;
        option.append(badge);

        // mousedown con preventDefault evita que el input pierda el foco antes de añadir el conjuro
        option.addEventListener('mousedown', (event) => {
            event.preventDefault();
            addSpell(spell.id);
        });
        return option;
    }));
    spellSuggestions.classList.toggle('d-none', suggestions.length === 0);
};

const addSpell = (id) => {
    preparedSpells.push(id);
    spellSearch.value = '';
    hideSpellSuggestions();
    renderSpells();
    saveCharacter();
};

const removeSpell = (index) => {
    preparedSpells.splice(index, 1);
    renderSpells();
    saveCharacter();
};

// Bonificador de ataque y daño de un conjuro; los de tirada de salvación muestran la CD
const getSpellAttackInfo = (spell) => {
    const { damage } = spell;
    if (!damage) return null;
    const ability = getOriginSpellAbilities().get(spell.id) ?? classes[classSelect.value]?.spellcastingAbility;
    const spellMod = ability ? calculateMod(getAbilityScore(ability)) : 0;
    const spellAttackBonus = pb + spellMod;
    const dice = damage.scaling?.filter((entry) => level >= entry.characterLevel).at(-1)?.dice ?? damage.dice;
    const modifierText = damage.addsAbilityModifier ? ` ${formatMod(spellMod)}` : '';
    const { castingModifier } = damage;
    const attack = castingModifier.type === 'save'
        ? `CD ${8 + spellAttackBonus}${castingModifier.ability ? ` (${abilityNames[castingModifier.ability]})` : ''}`
        : formatMod(spellAttackBonus);
    return { attack, damage: `${dice}${modifierText} ${damage.type}` };
};

// Un índice negativo marca un conjuro de especie (dote de origen): siempre está concedido y no se quita
const createSpellRow = (id, index) => {
    const spell = spellsById[id];
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.textContent = spell.name;
    nameCell.append(name, createInfoIcon(spell.description));
    if (index < 0) {
        const source = document.createElement('em');
        source.textContent = ' (dote de origen)';
        nameCell.append(source);
    }

    const levelCell = createCell(spell.level === 0 ? 'Truco' : `Nivel ${spell.level}`);
    const info = getSpellAttackInfo(spell);
    const attackCell = createCell(info?.attack ?? '—');
    const damageCell = createCell(info?.damage ?? '—');

    const removeCell = document.createElement('td');
    if (index >= 0) {
        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'btn btn-outline-danger btn-sm';
        removeButton.textContent = 'Quitar';
        removeButton.addEventListener('click', () => removeSpell(index));
        removeCell.append(removeButton);
    }

    row.append(nameCell, levelCell, attackCell, damageCell, removeCell);
    return row;
};

const renderSpells = () => {
    const originSpells = getOriginPicks('spell').filter((id) => spellsById[id]);
    spellList.replaceChildren(
        ...originSpells.map((id) => createSpellRow(id, -1)),
        ...preparedSpells.map((id, index) => createSpellRow(id, index)),
    );

    // Se oculta si la clase no lanza conjuros, salvo que una dote de origen conceda alguno o aún no haya clase
    const limits = getSpellLimits();
    spellsSection.classList.toggle('d-none', !limits && originSpells.length === 0 && classSelect.value !== '0');
    spellSearch.disabled = !limits;
    if (!limits) {
        spellLimitsStatus.textContent = classSelect.value === '0'
            ? 'Selecciona una clase para añadir conjuros.'
            : 'La clase seleccionada no lanza conjuros.';
        hideSpellSuggestions();
        return;
    }

    const counts = getPreparedSpellCounts();
    const knownLabel = limits.limitKind === 'known' ? 'conocidos' : 'preparados';
    spellLimitsStatus.textContent = `Trucos: ${counts.cantrips}/${limits.cantrips} · Conjuros ${knownLabel}: ${counts.leveled}/${limits.limit}`;
};

// Al bajar de nivel se quitan los conjuros que superan el nuevo límite, conservando el orden de la lista
const prunePreparedSpells = () => {
    const limits = getSpellLimits();
    const granted = getGrantedSpellIds();
    const counts = { cantrips: 0, leveled: 0 };

    preparedSpells = preparedSpells.filter((id) => {
        const spell = spellsById[id];
        if (!spell || !limits || granted.has(id)) return false;
        if (spell.level === 0) {
            if (counts.cantrips >= limits.cantrips) return false;
            counts.cantrips += 1;
            return true;
        }
        if (spell.level > limits.maxSpellLevel || counts.leveled >= limits.limit) return false;
        counts.leveled += 1;
        return true;
    });
};

spellSearch.addEventListener('focus', renderSpellSuggestions);
spellSearch.addEventListener('input', renderSpellSuggestions);
spellSearch.addEventListener('blur', hideSpellSuggestions);

// Funciones
async function loadClassesJSON() {
    const [classesResponse, skillsResponse, subclassesResponse, classChoicesResponse, classFeaturesResponse, choiceCatalogsResponse, spellcastingResponse, spellProgressionResponse, weaponsResponse, speciesResponse, armorResponse, backgroundsResponse] = await Promise.all([
        fetch('./data/classes.json'),
        fetch('./data/skills.json'),
        fetch('./data/subclasses.json'),
        fetch('./data/classChoices.json'),
        fetch('./data/classFeatures.json'),
        fetch('./data/choiceCatalogs.json'),
        fetch('./data/spellcasting.json'),
        fetch('./data/spellProgression.json'),
        fetch('./data/weapons.json'),
        fetch('./data/species.json'),
        fetch('./data/armor.json'),
        fetch('./data/backgrounds.json'),
    ]);
    classes = await classesResponse.json();
    skills = await skillsResponse.json();
    subclasses = await subclassesResponse.json();
    classChoices = await classChoicesResponse.json();
    classFeatures = await classFeaturesResponse.json();
    choiceCatalogs = await choiceCatalogsResponse.json();
    spellcastingData = await spellcastingResponse.json();
    spellProgression = await spellProgressionResponse.json();
    spellsById = Object.fromEntries((spellcastingData.spells ?? []).map((spell) => [spell.id, spell]));
    const weaponsData = await weaponsResponse.json();
    weaponsById = Object.fromEntries(weaponsData.weapons.map((weapon) => [weapon.id, weapon]));
    weaponMasteries = weaponsData.masteries ?? {};
    speciesList = (await speciesResponse.json()).species;
    armorData = await armorResponse.json();
    armorById = Object.fromEntries(armorData.armor.map((armor) => [armor.id, armor]));
    armorSelect.append(new Option('Sin armadura', ''));
    armorData.armor.forEach((armor) => armorSelect.append(new Option(`${armor.name} (${armor.category})`, armor.id)));
    populateSpeciesOptions();
    backgroundList = (await backgroundsResponse.json()).backgrounds;
    populateBackgroundOptions();
    buildSkillsList();


    Object.entries(classes).forEach(([id, characterClass]) => {
        const classOption = document.createElement('option');
        classOption.value = id;
        classOption.textContent = characterClass.name;
        classSelect.append(classOption);
    })

    characterReady = true;
    if (storedCharacter) {
        applyCharacter(storedCharacter);
    } else {
        saveCharacter();
    }
}

// Persistencia y personajes
const STORAGE_KEY = 'dnd-character';
const CHARACTER_VERSION = 5;
const nameInput = document.getElementById('char-name');
const exportButton = document.getElementById('export-character');
const loadButton = document.getElementById('load-character');
const characterFileInput = document.getElementById('character-file');

const readStoredCharacter = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
};
const storedCharacter = readStoredCharacter();

// Evita guardar valores por defecto antes de restaurar el personaje guardado
let characterReady = false;

const getCharacterData = () => ({
    version: CHARACTER_VERSION,
    name: nameInput.value,
    classId: classSelect.value,
    subclassId: subclassSelect.value,
    speciesId,
    speciesChoices: { ...speciesChoiceState },
    backgroundId,
    backgroundChoices: { ...backgroundChoices },
    level,
    characteristics: { ...characteristics },
    abilityMode,
    rolledHp,
    skillProficiencies: Object.entries(skillControls)
        .filter(([, { checkbox }]) => checkbox.checked)
        .map(([id]) => id),
    classChoices: { ...classChoiceState },
    inventory: [...inventory],
    armorId,
    shieldEquipped,
    spells: [...preparedSpells],
});

const saveCharacter = () => {
    if (!characterReady) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getCharacterData()));
};

// Acepta personajes de versiones anteriores (sin subclase, elecciones de clase, etc.) y descarta valores inválidos
const normalizeCharacter = (data) => {
    const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
    const stringArray = (value) => Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
    const savedCharacteristics = isObject(data.characteristics) ? data.characteristics : {};
    const savedChoices = isObject(data.classChoices) ? data.classChoices : {};

    return {
        name: typeof data.name === 'string' ? data.name : '',
        classId: typeof data.classId === 'string' ? data.classId : '0',
        subclassId: typeof data.subclassId === 'string' ? data.subclassId : '',
        speciesId: typeof data.speciesId === 'string' ? data.speciesId : '',
        speciesChoices: Object.fromEntries(Object.entries(isObject(data.speciesChoices) ? data.speciesChoices : {}).map(([id, values]) => [id, stringArray(values)])),
        backgroundId: typeof data.backgroundId === 'string' ? data.backgroundId : '',
        backgroundChoices: Object.fromEntries(Object.entries(isObject(data.backgroundChoices) ? data.backgroundChoices : {}).map(([id, values]) => [id, stringArray(values)])),
        level: Number.isInteger(data.level) ? Math.max(1, data.level) : 1,
        abilityMode: data.abilityMode === 'rolled' ? 'rolled' : 'pointBuy',
        rolledHp: Number.isInteger(data.rolledHp) && data.rolledHp >= 1 ? data.rolledHp : null,
        characteristics: Object.fromEntries(Object.keys(characteristics).map((key) => {
            const value = savedCharacteristics[key];
            // Los valores roleados no tienen límite; los de point-buy se ajustan al rango permitido
            if (!Number.isInteger(value)) return [key, ABILITY_MIN];
            if (data.abilityMode === 'rolled') return [key, value];
            return [key, Math.min(ABILITY_MAX, Math.max(ABILITY_MIN, value))];
        })),
        skillProficiencies: stringArray(data.skillProficiencies),
        classChoices: Object.fromEntries(Object.entries(savedChoices).map(([id, values]) => [id, stringArray(values)])),
        inventory: stringArray(data.inventory),
        armorId: typeof data.armorId === 'string' ? data.armorId : '',
        shieldEquipped: data.shieldEquipped === true,
        spells: stringArray(data.spells),
    };
};

const applyCharacter = (data) => {
    const saved = normalizeCharacter(data);

    nameInput.value = saved.name;
    classSelect.value = classes[saved.classId] ? saved.classId : '0';
    classSelect.dispatchEvent(new Event('change'));

    subclassSelect.value = getSubclassConfig()?.subclasses?.[saved.subclassId] ? saved.subclassId : '';
    abilityMode = saved.abilityMode;
    renderAbilityMode();
    rolledHp = saved.rolledHp;
    hpRolledInput.value = rolledHp ?? '';
    setLevel(saved.level);

    speciesId = speciesList.some((species) => species.id === saved.speciesId) ? saved.speciesId : '';
    speciesSelect.value = speciesId;
    speciesChoiceState = saved.speciesChoices;
    backgroundId = backgroundList.some((background) => background.id === saved.backgroundId) ? saved.backgroundId : '';
    backgroundSelect.value = backgroundId;
    backgroundChoices = saved.backgroundChoices;
    renderSpecies();

    Object.assign(characteristics, saved.characteristics);

    Object.entries(skillControls).forEach(([id, { checkbox }]) => {
        checkbox.checked = saved.skillProficiencies.includes(id) && allowedSkills.has(id);
    });
    updateSkills();

    // Solo se conservan las elecciones que pertenecen a la clase cargada
    const choiceIds = new Set(getClassChoiceList().map((choice) => choice.id));
    classChoiceState = Object.fromEntries(
        Object.entries(saved.classChoices).filter(([id]) => choiceIds.has(id))
    );
    renderClassChoices();

    // Descarta armas que ya no existen en weapons.json
    inventory = saved.inventory.filter((id) => weaponsById[id]);

    // Descarta una armadura que ya no existe en armor.json
    armorId = armorById[saved.armorId] ? saved.armorId : '';
    armorSelect.value = armorId;
    shieldEquipped = saved.shieldEquipped;
    shieldToggle.checked = shieldEquipped;

    // Descarta conjuros que no existen o que la clase cargada no puede elegir
    preparedSpells = saved.spells.filter((id) => spellsById[id]?.classes?.includes(classSelect.value));
    prunePreparedSpells();
    updateCharList();
};

const toCamelCase = (text) => text
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word, index) => {
        const lower = word.toLowerCase();
        return index === 0 ? lower : lower[0].toUpperCase() + lower.slice(1);
    })
    .join('');

const exportCharacter = () => {
    const data = getCharacterData();
    const fileName = `${toCamelCase(data.name) || 'personaje'}.json`;
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
};

nameInput.addEventListener('input', saveCharacter);
exportButton.addEventListener('click', exportCharacter);
loadButton.addEventListener('click', () => characterFileInput.click());
characterFileInput.addEventListener('change', async () => {
    const file = characterFileInput.files[0];
    if (!file) return;

    try {
        applyCharacter(JSON.parse(await file.text()));
    } catch {
        alert('El archivo no es un personaje válido.');
    }
    characterFileInput.value = '';
});
// Persistencia y personajes

loadClassesJSON();
updateCharList();
// Funciones




