// Elementos de interfaz compartidos por Modo creación y Modo juego
export const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

// El tema por clase lo aplica js/class-theme.js (cargado en <head> para evitar destellos)
export const applyClassBorderColor = (classId) => window.applyClassTheme(classId);

// Un único cuadro flotante para todos los iconos "i"; position: fixed evita que lo recorten listas con scroll
let tooltip = null;
let hideTimer = null;

const hideTooltip = () => {
    clearTimeout(hideTimer);
    if (tooltip) tooltip.hidden = true;
};

// La demora permite pasar el cursor al cuadro para leer descripciones largas
const scheduleHideTooltip = () => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideTooltip, 150);
};

const getTooltip = () => {
    if (tooltip) return tooltip;
    tooltip = el('div', 'info-tooltip');
    tooltip.id = 'info-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    tooltip.addEventListener('mouseleave', scheduleHideTooltip);
    document.body.append(tooltip);
    // El icono puede desaparecer al volver a renderizar sin disparar mouseleave
    ['input', 'change', 'click', 'keydown'].forEach((type) => document.addEventListener(type, hideTooltip));
    document.addEventListener('scroll', (event) => {
        if (event.target !== tooltip) hideTooltip();
    }, true);
    return tooltip;
};

const showTooltip = (anchor, text) => {
    const box = getTooltip();
    clearTimeout(hideTimer);
    box.textContent = text;
    box.hidden = false;
    const margin = 8;
    const rect = anchor.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = box;
    const below = rect.bottom + 4;
    const top = below + offsetHeight + margin <= window.innerHeight
        ? below
        : Math.max(margin, rect.top - offsetHeight - 4);
    box.style.top = `${top}px`;
    box.style.left = `${Math.max(margin, Math.min(rect.left, document.documentElement.clientWidth - offsetWidth - margin))}px`;
};

export const createInfoIcon = (text) => {
    const button = el('button', 'info-icon', 'i');
    button.type = 'button';
    button.setAttribute('aria-label', 'Descripción');
    button.setAttribute('aria-describedby', 'info-tooltip');
    const show = () => showTooltip(button, text);
    button.addEventListener('mouseenter', show);
    button.addEventListener('focus', show);
    button.addEventListener('mouseleave', scheduleHideTooltip);
    button.addEventListener('blur', scheduleHideTooltip);
    // Dentro de sugerencias, pulsar el icono no debe elegir el elemento ni quitar el foco del buscador
    button.addEventListener('mousedown', (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
    button.addEventListener('click', (event) => {
        event.stopPropagation();
        show();
    });
    return button;
};

export const createStatBox = (value, label, { valueClass = 'fs-4', proficient = false, accent = '', bordered = true, fill = false } = {}) => {
    const tone = accent || (proficient ? 'warning' : '');
    const box = el('div', `stat-box ${bordered ? 'border' : ''} rounded-2 py-2 text-center flex-shrink-0 ${fill ? 'w-100 px-1' : 'px-3 text-nowrap'} ${tone ? `border-${tone} text-${tone}` : ''}`);
    box.append(el('div', `${valueClass} fw-bold`, value), el('div', `small ${tone ? '' : 'text-body-secondary'}`, label));
    return box;
};
