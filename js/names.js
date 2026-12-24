// Nombres en español para mostrar en la interfaz (las claves de los JSON están en inglés)
export const abilityNames = {
    str: 'Fuerza',
    dex: 'Destreza',
    con: 'Constitución',
    int: 'Inteligencia',
    wis: 'Sabiduría',
    cha: 'Carisma',
};

export const armorNames = {
    light: 'Ligera',
    medium: 'Media',
    heavy: 'Pesada',
    shields: 'Escudos',
};

export const armorRestrictionNames = {
    nonMetal: 'No metálica',
};

export const weaponNames = {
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

export const toolNames = {
    'Musical instrument': 'Instrumento musical',
    'Herbalism kit': 'Kit de herboristería',
    'Thieves tools': 'Herramientas de ladrón',
    'Artisan tool or musical instrument': 'Herramienta de artesano o instrumento musical',
};

export const SPECIES_CHOICE_LABELS = {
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

export const ORIGIN_OPTION_NAMES = {
    cleric: 'Clérigo',
    druid: 'Druida',
    wizard: 'Mago',
    intelligence: 'Inteligencia',
    wisdom: 'Sabiduría',
    charisma: 'Carisma',
};

export const translate = (names, keys) => keys.map((key) => names[key] ?? key);
