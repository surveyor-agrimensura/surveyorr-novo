import type { Feature, GeoJsonProperties, Geometry, Position } from 'geojson';

export type PrintMapFeature = Feature<Geometry, GeoJsonProperties>;
export type PrintCoordinate = [longitude: number, latitude: number];

function isSamePoint(a: Position | undefined, b: Position | undefined) {
  return !!a && !!b && a[0] === b[0] && a[1] === b[1];
}

/** Collects every polygon ring in WGS84 order and omits duplicate closing vertices. */
export function polygonPrintCoordinates(feature: PrintMapFeature): PrintCoordinate[] {
  const geometry = feature.geometry;
  if (geometry.type !== 'Polygon' && geometry.type !== 'MultiPolygon') return [];
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.flatMap(polygon => polygon.flatMap(ring => {
    const openRing = ring.length > 1 && isSamePoint(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring;
    return openRing.map(([longitude, latitude]) => [longitude, latitude] as PrintCoordinate);
  }));
}

export function printFeatureName(feature: PrintMapFeature): string {
  const savedName = String(feature.properties?.name || '').trim();
  return savedName || (feature.id == null ? 'Polígono' : `Feição ${String(feature.id)}`);
}
