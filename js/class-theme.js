// Tema por clase. Es un script clásico (no módulo) para poder cargarse en <head> y aplicar
// los colores antes del primer pintado, evitando un destello del color por defecto al cambiar de página.
(() => {
    const CLASS_BORDER_COLORS = {
        barbarian: '#C0392B',
        bard: '#9B59B6',
        cleric: '#D4AC0D',
        druid: '#39845A',
        fighter: '#52758C',
        monk: '#D98B32',
        paladin: '#E8DFC5',
        ranger: '#788B45',
        rogue: '#50545B',
        sorcerer: '#C04482',
        warlock: '#633C83',
        wizard: '#3867B7',
    };

    const channels = (hex) => hex.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
    const toHex = (values) => `#${values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

    // Oscurece un color multiplicando cada canal por el factor indicado
    const darken = (hex, factor) => toHex(channels(hex).map((value) => value * factor));

    // Aclara un color mezclándolo con blanco según la proporción indicada
    const lighten = (hex, amount) => toHex(channels(hex).map((value) => value + (255 - value) * amount));

    // Texto casi negro o blanco según la luminosidad del color de la clase, para que siempre se lea
    const readableText = (hex) => {
        const [r, g, b] = channels(hex);
        return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? '#1a1a1a' : '#ffffff';
    };

    // Sin clase (o clase desconocida) se elimina el override y vuelve el borde y fondo por defecto del tema
    const applyClassTheme = (classId) => {
        const root = document.documentElement;
        const color = CLASS_BORDER_COLORS[classId];
        const overrides = {
            '--bs-border-color': color,
            '--bs-card-border-color': color,
            '--bs-body-bg': color && darken(color, 0.12),
            '--class-color': color,
            '--class-light': color && lighten(color, 0.5),
            '--class-text': color && readableText(color),
        };
        Object.entries(overrides).forEach(([property, value]) => {
            if (value) root.style.setProperty(property, value);
            else root.style.removeProperty(property);
        });
    };

    window.applyClassTheme = applyClassTheme;

    // Aplica el tema guardado antes de que se pinte la página
    try {
        const saved = JSON.parse(localStorage.getItem('dnd-character'));
        applyClassTheme(saved && typeof saved.classId === 'string' ? saved.classId : '0');
    } catch {
        applyClassTheme('0');
    }
})();
