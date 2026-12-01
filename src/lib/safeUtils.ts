import createDOMPurify from 'dompurify';

// Instância singleton do DOMPurify configurada para o ambiente do navegador.
let DOMPurify: ReturnType<typeof createDOMPurify>;
if (typeof window !== 'undefined') {
  DOMPurify = createDOMPurify(window);
}

/**
 * Sanitiza uma string HTML utilizando a biblioteca DOMPurify.
 * Previne ataques XSS removendo scripts e manipuladores de eventos maliciosos.
 */
export function sanitizeHtml(html: string): string {
  if (!html || typeof DOMPurify === 'undefined') return html;
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'b', 'i', 'em', 'strong', 'a', 'p', 'ul', 'ol', 'li', 'br', 'span', 'div'
    ],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel']
  });
}

/**
 * Parse seguro de JSON. Retorna o valor parseado ou o fallback em caso de erro.
 * Evita que dados corrompidos no localStorage quebrem a aplicação.
 */
export function safeJsonParse<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`[safeJsonParse] Falha ao parsear chave "${key}":`, error);
    return fallback;
  }
}

/**
 * Valida se um valor é um Feature GeoJSON válido.
 */
export function isValidGeoJsonFeature(value: unknown): boolean {
  return !!value && typeof value === 'object' && 'geometry' in value && !!value.geometry && typeof value.geometry === 'object' && 'type' in value.geometry && 'coordinates' in value.geometry && Array.isArray((value.geometry as any).coordinates);
}

/**
 * Valida e filtra uma coleção de Features GeoJSON.
 */
export function safeFilterFeatures(value: unknown): Array<{ type: 'Feature'; geometry: any; properties: any; id?: string | number }> {
  if (!value || typeof value !== 'object') return [];
  const data = value as { type?: string; features?: unknown[] };
  if (data.type === 'FeatureCollection' && Array.isArray(data.features)) {
    return data.features.filter(isValidGeoJsonFeature).map((f: any) => ({ ...f, properties: f.properties || {} }));
  }
  if (data.type === 'Feature' && isValidGeoJsonFeature(value)) {
    const feat = value as any;
    return [{ ...feat, properties: feat.properties || {} }];
  }
  return [];
}