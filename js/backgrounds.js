// Reglas de trasfondos compartidas por Modo creación y Modo juego.
// `choices` es el estado guardado: { asiMode, plus2, plus1, feat, skills, tool }, cada uno como lista de textos.
const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ABILITY_SCORE_CAP = 20;
export const TOOL_CATALOGS = ['artisanTools', 'musicalInstruments', 'gamingSets', 'otherTools'];

export const getBackgroundAbilityPool = (background) => (background?.custom ? ABILITY_KEYS : background?.abilityScores ?? []);

// Custom solo admite +2/+1; los demás también +1 a sus tres características
export const getBackgroundAsiMode = (background, choices) => (!background?.custom && choices.asiMode?.[0] === '1-1-1' ? '1-1-1' : '2-1');

export const getBackgroundAbilityBonuses = (background, choices) => {
    const bonuses = Object.fromEntries(ABILITY_KEYS.map((key) => [key, 0]));
    const pool = getBackgroundAbilityPool(background);
    if (!pool.length) return bonuses;
    if (getBackgroundAsiMode(background, choices) === '1-1-1') {
        pool.forEach((key) => { bonuses[key] = 1; });
        return bonuses;
    }
    const plus2 = choices.plus2?.[0];
    const plus1 = choices.plus1?.[0];
    if (pool.includes(plus2)) bonuses[plus2] = 2;
    if (pool.includes(plus1) && plus1 !== plus2) bonuses[plus1] = 1;
    return bonuses;
};

// El aumento del trasfondo no puede llevar una puntuación por encima de 20
export const addBackgroundBonus = (score, bonus) => score + Math.max(0, Math.min(bonus, ABILITY_SCORE_CAP - score));

export const getBackgroundSkills = (background, choices) => (background?.custom ? choices.skills ?? [] : background?.skills ?? [])
    .filter(Boolean);

export const getBackgroundToolId = (background, choices) => background?.tool?.id ?? choices.tool?.[0] ?? '';

// Valor "featId:pick1,pick2,..." de la dote; las picks fijas del trasfondo (lista de Magic Initiate) siempre se imponen
export const getBackgroundFeatValue = (background, choices, getFeat) => {
    if (!background) return '';
    const [savedId = '', savedPicks = ''] = (choices.feat?.[0] ?? '').split(':');
    const featId = background.custom ? savedId : background.feat.id;
    const item = featId ? getFeat(featId) : null;
    if (!item) return '';
    const picks = savedId === featId && savedPicks ? savedPicks.split(',') : [];
    let offset = 0;
    (item.choices ?? []).forEach((subChoice) => {
        const fixed = background.feat?.preset?.[subChoice.id];
        for (let i = 0; i < subChoice.choose; i += 1) picks[offset + i] = fixed ?? picks[offset + i] ?? '';
        offset += subChoice.choose;
    });
    return picks.some(Boolean) ? `${featId}:${picks.join(',')}` : featId;
};
