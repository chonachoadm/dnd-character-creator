// Datos estáticos cargados desde ./data (se rellena una vez con loadData)
export const data = {
    classes: {},
    skills: {},
    subclasses: {},
    classChoices: {},
    classFeatures: {},
    choiceCatalogs: {},
    spellcasting: {},
    spellProgression: {},
    weaponsById: {},
    spellsById: {},
    speciesList: [],
    armorData: { armor: [], shield: { bonus: 0 }, unarmoredDefense: {} },
    armorById: {},
    bonusActions: { actions: [] },
    backgroundList: [],
};

const FILES = [
    'classes.json',
    'skills.json',
    'subclasses.json',
    'classChoices.json',
    'classFeatures.json',
    'choiceCatalogs.json',
    'spellcasting.json',
    'spellProgression.json',
    'weapons.json',
    'species.json',
    'armor.json',
    'bonusActions.json',
    'backgrounds.json',
];

const fetchJson = async (file) => {
    const response = await fetch(`./data/${file}`);
    if (!response.ok) throw new Error(`No se pudo cargar ${file}`);
    return response.json();
};

export const loadData = async () => {
    const [classes, skills, subclasses, classChoices, classFeatures, choiceCatalogs, spellcasting, spellProgression, weapons, species, armor, bonusActions, backgrounds] =
        await Promise.all(FILES.map(fetchJson));

    Object.assign(data, {
        classes,
        skills,
        subclasses,
        classChoices,
        classFeatures,
        choiceCatalogs,
        spellcasting,
        spellProgression,
        speciesList: species.species,
        armorData: armor,
        bonusActions,
        backgroundList: backgrounds.backgrounds,
    });
    data.spellsById = Object.fromEntries((spellcasting.spells ?? []).map((spell) => [spell.id, spell]));
    data.weaponsById = Object.fromEntries(weapons.weapons.map((weapon) => [weapon.id, weapon]));
    data.armorById = Object.fromEntries(armor.armor.map((item) => [item.id, item]));
};
