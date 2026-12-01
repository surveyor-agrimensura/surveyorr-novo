/**
 * Web Worker para cálculos geométricos pesados.
 * Move validações topológicas, cálculos de área e perímetro para fora da thread principal.
 */

interface GeometryMessage {
 type: 'calculate' | 'validate';
 geometry: any;
 id?: string | number;
}

interface GeometryResult {
 type: 'result' | 'error';
 id?: string | number;
 data?: any;
 error?: string;
}

/**
 * Calcula a área esférica aproximada (m²) usando a fórmula de Haversine.
 * Não substitui cálculo geodésico certificado, mas é suficiente para UI.
 */
function calculateArea(coords: number[][]): { area: number; perimeter: number } {
 if (coords.length < 3) return { area: 0, perimeter: 0 };

 const rad = Math.PI / 180;
 const R = 6378137; // Raio da Terra em metros

 let sum = 0;
 let peri = 0;

 for (let i = 0; i < coords.length; i++) {
 const a = coords[i];
 const b = coords[(i + 1) % coords.length];

 // Perímetro
 const dLat = (b[0] - a[0]) * rad;
 const dLon = (b[1] - a[1]) * rad;
 const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
 peri += 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));

 // Área
 const latA = a[1] * rad;
 const latB = b[1] * rad;
 const u = (latB - latA) / 2;
 const sinc = Math.abs(u) < 1e-4 ? 1 - u * u / 6 + u * u * u * u / 120 : Math.sin(u) / u;
 sum += (b[0] - a[0]) * rad * Math.sin((latA + latB) / 2) * sinc;
 }

 return {
 area: Math.abs(sum) * R ** 2,
 perimeter: peri
 };
}

/**
 * Valida topologia básica de um polígono.
 */
function validateTopology(coords: number[][]): { errors: string[]; warnings: string[] } {
 const errors: string[] = [];
 const warnings: string[] = [];

 if (coords.length < 4) {
 errors.push('Polígono deve ter pelo menos 4 vértices');
 return { errors, warnings };
 }

 // Verifica se o polígono está fechado
 const first = coords[0];
 const last = coords[coords.length - 1];
 if (first[0] !== last[0] || first[1] !== last[1]) {
 errors.push('Polígono não está fechado (primeiro e último vértice diferem)');
 }

 // Verifica vértices duplicados consecutivos
 for (let i = 0; i < coords.length - 1; i++) {
 if (coords[i][0] === coords[i + 1][0] && coords[i][1] === coords[i + 1][1]) {
 warnings.push(`Vértices duplicados consecutivos na posição ${i}`);
 }
 }

 // Verifica autointerseção básica (simplificado)
 for (let i = 0; i < coords.length - 1; i++) {
 for (let j = i + 2; j < coords.length - 1; j++) {
 if (i === 0 && j === coords.length - 2) continue; // Ignora aresta de fechamento

 const p1 = coords[i];
 const p2 = coords[i + 1];
 const p3 = coords[j];
 const p4 = coords[j + 1];

 // Detecção simples de interseção de segmentos
 const denom = (p4[1] - p3[1]) * (p2[0] - p1[0]) - (p4[0] - p3[0]) * (p2[1] - p1[1]);
 if (denom === 0) continue;

 const ua = ((p4[0] - p3[0]) * (p1[1] - p3[1]) - (p4[1] - p3[1]) * (p1[0] - p3[0])) / denom;
 const ub = ((p2[0] - p1[0]) * (p1[1] - p3[1]) - (p2[1] - p1[1]) * (p1[0] - p3[0])) / denom;

 if (ua >= 0 && ua <= 1 && ub >= 0 && ub <= 1) {
 errors.push(`Autointerseção detectada entre segmentos ${i}-${i+1} e ${j}-${j+1}`);
 }
 }
 }

 return { errors, warnings };
}

self.onmessage = function(e: MessageEvent<GeometryMessage>) {
 try {
 const { type, geometry, id } = e.data;

 if (type === 'calculate') {
 const coords = geometry.type === 'Polygon'
 ? geometry.coordinates[0]
 : geometry.type === 'MultiPolygon'
 ? geometry.coordinates[0][0]
 : null;

 if (!coords) {
 self.postMessage({ type: 'error', id, error: 'Geometria não suportada' });
 return;
 }

 const result = calculateArea(coords);
 self.postMessage({ type: 'result', id, data: result });
 } else if (type === 'validate') {
 const coords = geometry.type === 'Polygon'
 ? geometry.coordinates[0]
 : geometry.type === 'MultiPolygon'
 ? geometry.coordinates[0][0]
 : null;

 if (!coords) {
 self.postMessage({ type: 'error', id, error: 'Geometria não suportada' });
 return;
 }

 const result = validateTopology(coords);
 self.postMessage({ type: 'result', id, data: result });
 }
 } catch (err) {
 self.postMessage({
 type: 'error',
 id: e.data.id,
 error: err instanceof Error ? err.message : 'Erro desconhecido'
 });
 }
};