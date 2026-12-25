// Elementos de interfaz compartidos por Modo creación y Modo juego
export const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

// El tema por clase lo aplica js/class-theme.js (cargado en <head> para evitar destellos)
export const applyClassBorderColor = (classId) => window.applyClassTheme(classId);

export const createStatBox = (value, label, { valueClass = 'fs-4', proficient = false, accent = '', bordered = true, fill = false } = {}) => {
    const tone = accent || (proficient ? 'warning' : '');
    const box = el('div', `stat-box ${bordered ? 'border' : ''} rounded-2 py-2 text-center flex-shrink-0 ${fill ? 'w-100 px-1' : 'px-3 text-nowrap'} ${tone ? `border-${tone} text-${tone}` : ''}`);
    box.append(el('div', `${valueClass} fw-bold`, value), el('div', `small ${tone ? '' : 'text-body-secondary'}`, label));
    return box;
};
