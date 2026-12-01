import { describe, expect, it } from 'vitest';
import { measureMapGeometry } from '../src/features/map/geometryMetrics';
import { polygonPrintCoordinates, printFeatureName } from '../src/features/map/mapPrintData';

describe('dados da prancha técnica', () => {
  it('lista os vértices sem repetir os pontos que fecham os anéis', () => {
    const feature = {
      type: 'Feature', id: 'talhao-1', properties: { name: 'Talhão Norte' },
      geometry: { type: 'Polygon', coordinates: [[[-40, -12], [-39.999, -12], [-39.999, -12.001], [-40, -12.001], [-40, -12]]] },
    } as const;
    const points = polygonPrintCoordinates(feature as never);
    expect(points).toHaveLength(measureMapGeometry(feature.geometry).vertexCount);
    expect(points).toHaveLength(4);
    expect(printFeatureName(feature as never)).toBe('Talhão Norte');
  });

  it('inclui os anéis e partes de um multipolígono na lista de coordenadas', () => {
    const feature = {
      type: 'Feature', id: 'multi', properties: {},
      geometry: { type: 'MultiPolygon', coordinates: [
        [[[-40, -12], [-39.999, -12], [-39.999, -12.001], [-40, -12]]],
        [[[-39, -12], [-38.999, -12], [-38.999, -12.001], [-39, -12]], [[-38.9998, -12.0002], [-38.9996, -12.0002], [-38.9997, -12.0004], [-38.9998, -12.0002]]],
      ] },
    } as const;
    const points = polygonPrintCoordinates(feature as never);
    expect(points).toHaveLength(measureMapGeometry(feature.geometry).vertexCount);
    expect(points).toHaveLength(9);
    expect(printFeatureName(feature as never)).toBe('Feição multi');
  });
});
