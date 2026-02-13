/**
 * EDPT Trainer - SVG Figure Renderer
 * Converts structured shape data to inline SVGs for figure analogy questions
 */

const FigureRenderer = {
    // SVG namespace
    NS: 'http://www.w3.org/2000/svg',

    // Default canvas size
    SIZE: 80,

    /**
     * Shape path generators - return SVG path data or element creation functions
     */
    shapes: {
        circle(cx, cy, size) {
            return { tag: 'circle', attrs: { cx, cy, r: size * 0.4 } };
        },
        square(cx, cy, size) {
            const half = size * 0.35;
            return { tag: 'rect', attrs: { x: cx - half, y: cy - half, width: half * 2, height: half * 2 } };
        },
        triangle(cx, cy, size) {
            const r = size * 0.4;
            const points = [
                [cx, cy - r],
                [cx - r * 0.866, cy + r * 0.5],
                [cx + r * 0.866, cy + r * 0.5]
            ].map(p => p.join(',')).join(' ');
            return { tag: 'polygon', attrs: { points } };
        },
        diamond(cx, cy, size) {
            const r = size * 0.4;
            const points = [
                [cx, cy - r],
                [cx + r * 0.7, cy],
                [cx, cy + r],
                [cx - r * 0.7, cy]
            ].map(p => p.join(',')).join(' ');
            return { tag: 'polygon', attrs: { points } };
        },
        pentagon(cx, cy, size) {
            const r = size * 0.38;
            const pts = [];
            for (let i = 0; i < 5; i++) {
                const angle = (i * 72 - 90) * Math.PI / 180;
                pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
            }
            return { tag: 'polygon', attrs: { points: pts.map(p => p.join(',')).join(' ') } };
        },
        hexagon(cx, cy, size) {
            const r = size * 0.38;
            const pts = [];
            for (let i = 0; i < 6; i++) {
                const angle = (i * 60 - 90) * Math.PI / 180;
                pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
            }
            return { tag: 'polygon', attrs: { points: pts.map(p => p.join(',')).join(' ') } };
        },
        star(cx, cy, size) {
            const outer = size * 0.4;
            const inner = size * 0.18;
            const pts = [];
            for (let i = 0; i < 5; i++) {
                const outerAngle = (i * 72 - 90) * Math.PI / 180;
                const innerAngle = ((i * 72) + 36 - 90) * Math.PI / 180;
                pts.push([cx + outer * Math.cos(outerAngle), cy + outer * Math.sin(outerAngle)]);
                pts.push([cx + inner * Math.cos(innerAngle), cy + inner * Math.sin(innerAngle)]);
            }
            return { tag: 'polygon', attrs: { points: pts.map(p => p.join(',')).join(' ') } };
        },
        cross(cx, cy, size) {
            const arm = size * 0.35;
            const thick = size * 0.12;
            const d = `M${cx - thick},${cy - arm} h${thick * 2} v${arm - thick} h${arm - thick} v${thick * 2} h${-(arm - thick)} v${arm - thick} h${-thick * 2} v${-(arm - thick)} h${-(arm - thick)} v${-thick * 2} h${arm - thick} Z`;
            return { tag: 'path', attrs: { d } };
        },
        arrow(cx, cy, size) {
            const r = size * 0.38;
            const pts = [
                [cx + r, cy],
                [cx, cy - r * 0.6],
                [cx, cy - r * 0.2],
                [cx - r, cy - r * 0.2],
                [cx - r, cy + r * 0.2],
                [cx, cy + r * 0.2],
                [cx, cy + r * 0.6]
            ].map(p => p.join(',')).join(' ');
            return { tag: 'polygon', attrs: { points: pts } };
        }
    },

    /**
     * Create an SVG element with given attributes
     */
    createSvgElement(tag, attrs = {}) {
        const el = document.createElementNS(this.NS, tag);
        for (const [key, val] of Object.entries(attrs)) {
            el.setAttribute(key, val);
        }
        return el;
    },

    /**
     * Get fill style from fill descriptor
     */
    getFillStyle(fill, svgEl) {
        if (fill === 'black') return '#1a1a2e';
        if (fill === 'white') return '#ffffff';
        if (fill === 'gray' || fill === 'grey') return '#888888';
        if (fill === 'striped') {
            // Create a pattern
            const patternId = 'stripe-' + Math.random().toString(36).substr(2, 6);
            const defs = svgEl.querySelector('defs') || this.createSvgElement('defs');
            if (!svgEl.querySelector('defs')) svgEl.insertBefore(defs, svgEl.firstChild);

            const pattern = this.createSvgElement('pattern', {
                id: patternId, width: '6', height: '6',
                patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'
            });
            const line = this.createSvgElement('line', {
                x1: '0', y1: '0', x2: '0', y2: '6',
                stroke: '#1a1a2e', 'stroke-width': '2'
            });
            pattern.appendChild(line);
            defs.appendChild(pattern);

            return `url(#${patternId})`;
        }
        return fill || '#1a1a2e';
    },

    /**
     * Render a single shape layer into an SVG
     * @param {SVGElement} svg - Parent SVG element
     * @param {object} shapeData - {shape, fill, rotation, size, position}
     * @param {number} cx - Center X
     * @param {number} cy - Center Y
     * @param {number} baseSize - Base size
     */
    renderShape(svg, shapeData, cx, cy, baseSize) {
        if (!shapeData || !shapeData.shape) return;

        const shapeFn = this.shapes[shapeData.shape];
        if (!shapeFn) return;

        const sizeMultiplier = shapeData.size || 1;
        const size = baseSize * sizeMultiplier;

        // Handle position offset
        let px = cx, py = cy;
        if (shapeData.position === 'top') py = cy - baseSize * 0.15;
        else if (shapeData.position === 'bottom') py = cy + baseSize * 0.15;
        else if (shapeData.position === 'left') px = cx - baseSize * 0.15;
        else if (shapeData.position === 'right') px = cx + baseSize * 0.15;

        const shapeInfo = shapeFn(px, py, size);
        const el = this.createSvgElement(shapeInfo.tag, shapeInfo.attrs);

        // Apply fill
        const fillColor = this.getFillStyle(shapeData.fill || 'black', svg);
        el.setAttribute('fill', fillColor);
        el.setAttribute('stroke', '#1a1a2e');
        el.setAttribute('stroke-width', '1.5');

        // Apply rotation
        if (shapeData.rotation) {
            el.setAttribute('transform', `rotate(${shapeData.rotation} ${px} ${py})`);
        }

        svg.appendChild(el);
    },

    /**
     * Render a complete figure (outer + inner) as an SVG
     * @param {object} figureData - {outer: {...}, inner: {...}}
     * @returns {SVGElement}
     */
    createFigureSvg(figureData, size = 80) {
        const svg = this.createSvgElement('svg', {
            width: size, height: size,
            viewBox: `0 0 ${size} ${size}`
        });

        const bg = this.createSvgElement('rect', {
            width: size, height: size,
            fill: 'white', rx: '4'
        });
        svg.appendChild(bg);

        const cx = size / 2;
        const cy = size / 2;

        // Render outer shape (larger)
        if (figureData.outer) {
            this.renderShape(svg, figureData.outer, cx, cy, size);
        }

        // Render inner shape (smaller)
        if (figureData.inner) {
            const innerData = { ...figureData.inner, size: (figureData.inner.size || 0.5) };
            this.renderShape(svg, innerData, cx, cy, size);
        }

        return svg;
    },

    /**
     * Render a single figure into a container element
     * @param {HTMLElement} container
     * @param {object} figureData
     */
    renderSingleFigure(container, figureData, size = 60) {
        container.textContent = '';
        const svg = this.createFigureSvg(figureData, size);
        container.appendChild(svg);
    },

    /**
     * Render the full analogy layout: [X] -> [Y] :: [Z] -> [?]
     * @param {HTMLElement} container - Figure area container
     * @param {object} question - Question with figureX, figureY, figureZ
     */
    renderAnalogy(container, question) {
        container.textContent = '';

        const grid = document.createElement('div');
        grid.className = 'figure-analogy-grid';

        // Figure X
        const xDiv = document.createElement('div');
        xDiv.className = 'figure-svg';
        xDiv.appendChild(this.createFigureSvg(question.figureX, 90));
        grid.appendChild(xDiv);

        // Arrow
        const arrow1 = document.createElement('div');
        arrow1.className = 'figure-arrow';
        arrow1.textContent = '\u2192';
        grid.appendChild(arrow1);

        // Figure Y
        const yDiv = document.createElement('div');
        yDiv.className = 'figure-svg';
        yDiv.appendChild(this.createFigureSvg(question.figureY, 90));
        grid.appendChild(yDiv);

        // Separator (::)
        const sep = document.createElement('div');
        sep.className = 'figure-separator';
        sep.textContent = '::';
        grid.appendChild(sep);

        // Figure Z
        const zDiv = document.createElement('div');
        zDiv.className = 'figure-svg';
        zDiv.appendChild(this.createFigureSvg(question.figureZ, 90));
        grid.appendChild(zDiv);

        // Arrow
        const arrow2 = document.createElement('div');
        arrow2.className = 'figure-arrow';
        arrow2.textContent = '\u2192';
        grid.appendChild(arrow2);

        // Unknown (?)
        const qDiv = document.createElement('div');
        qDiv.className = 'figure-svg figure-unknown';
        qDiv.textContent = '?';
        qDiv.style.cssText = 'font-size: 2rem; font-weight: 700; color: var(--accent-primary);';
        grid.appendChild(qDiv);

        container.appendChild(grid);
    }
};

// Export
window.FigureRenderer = FigureRenderer;
