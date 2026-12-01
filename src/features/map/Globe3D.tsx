import { useEffect, useRef, useState } from 'react';
import type { Feature, FeatureCollection, GeoJsonProperties, Geometry, Position } from 'geojson';
import { Protocol } from 'pmtiles';
import { addProtocol, Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { visibleOnMap, type MapGeometryFeature } from './importedPointPolygon';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(mapLibreWorkerUrl);

let pmtilesProtocolRegistered = false;
let pmtilesProtocol: Protocol | null = null;

function registerPmtilesProtocol(): void {
 if (pmtilesProtocolRegistered) return;
 pmtilesProtocol = new Protocol();
 addProtocol('pmtiles', pmtilesProtocol.tile);
 pmtilesProtocolRegistered = true;
}

export type GlobeBounds = [[number, number], [number, number]];

export interface Globe3DController {
 flyTo: (center: [number, number], zoom: number) => void;
 fitBounds: (bounds: GlobeBounds, options?: { padding?: number; maxZoom?: number }) => void;
 zoomIn: () => void;
 zoomOut: () => void;
}

type MapLocation = [number, number]; // [latitude, longitude]
type PixelPoint = [number, number];

interface Globe3DProps {
 center: [number, number];
 zoom: number;
 terrainUrl: string;
 features: MapGeometryFeature[];
 draft: MapLocation[];
 tool: string;
 selectedFeatureId: string | null;
 editingFeatureId: string | null;
 onMapClick: (location: MapLocation) => void;
 onFeatureClick: (featureId: string) => void;
 onFeatureContext: (featureId: string, location: MapLocation, point: PixelPoint) => void;
 onMapContext: (location: MapLocation, point: PixelPoint) => void;
 onMoveVertex: (featureId: string, vertexIndex: number, coordinate: [number, number]) => void;
 onFinishDrawing: () => void;
 onViewChange: (center: [number, number], zoom: number) => void;
 onControllerChange?: (controller: Globe3DController | null) => void;
}

const FEATURE_SOURCE = 'operational-features';
const DRAFT_SOURCE = 'operational-draft';
const BUILDING_SOURCE = 'overture-global-buildings';
const BUILDING_LAYER = 'overture-building-extrusion';
const BUILDING_PART_LAYER = 'overture-building-part-extrusion';
const BUILDING_FALLBACK_SOURCE = 'openfreemap-buildings-fallback';
const BUILDING_FALLBACK_LAYER = 'openfreemap-buildings-extrusion-fallback';
const BUILDING_ARCHIVE_URL = 'pmtiles://https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/buildings.pmtiles';
const HIT_LAYERS = ['operational-feature-fill', 'operational-feature-line', 'operational-feature-points'];
function featureCollection(features: MapGeometryFeature[], selectedFeatureId: string | null): FeatureCollection {
 return {
  type: 'FeatureCollection',
  features: features.filter(feature => visibleOnMap(feature, features)).map(feature => ({
   ...feature,
   properties: {
    ...feature.properties,
    __mapFeatureId: String(feature.id ?? ''),
    __selected: String(feature.id ?? '') === selectedFeatureId,
   },
  })),
 };
}

function draftCollection(points: MapLocation[], hover: MapLocation | null): FeatureCollection {
 const positions: Position[] = points.map(([latitude, longitude]) => [longitude, latitude]);
 const preview: Position[] = hover ? [...positions, [hover[1], hover[0]]] : positions;
 const features: Feature<Geometry, GeoJsonProperties>[] = [];
 if (preview.length >= 2) {
  features.push({ type: 'Feature', properties: { kind: 'draft-line' }, geometry: { type: 'LineString', coordinates: preview } });
 }
 if (preview.length >= 3) {
  const ring = [...preview, [...preview[0]]];
  features.push({ type: 'Feature', properties: { kind: 'draft-area' }, geometry: { type: 'Polygon', coordinates: [ring] } });
 }
 positions.forEach((coordinate, index) => features.push({
  type: 'Feature',
  properties: { kind: 'draft-point', index },
  geometry: { type: 'Point', coordinates: coordinate },
 }));
 return { type: 'FeatureCollection', features };
}

function moveExteriorVertex(feature: MapGeometryFeature, index: number, coordinate: [number, number]): MapGeometryFeature {
 if (feature.geometry.type !== 'Polygon') return feature;
 const rings = feature.geometry.coordinates;
 const exterior = rings[0]?.map(position => [...position]) ?? [];
 const isClosed = exterior.length > 1 && exterior[0][0] === exterior.at(-1)?.[0] && exterior[0][1] === exterior.at(-1)?.[1];
 const open = isClosed ? exterior.slice(0, -1) : exterior;
 if (!open[index]) return feature;
 open[index] = [coordinate[0], coordinate[1], ...open[index].slice(2)];
 const closed = [...open.map(position => [...position]), [...open[0]]];
 return { ...feature, geometry: { ...feature.geometry, coordinates: [closed, ...rings.slice(1)] } };
}

export function Globe3D({
 center, zoom, terrainUrl, features, draft, tool, selectedFeatureId, editingFeatureId,
 onMapClick, onFeatureClick, onFeatureContext, onMapContext, onMoveVertex, onFinishDrawing,
 onViewChange, onControllerChange,
}: Globe3DProps) {
 const containerRef = useRef<HTMLDivElement>(null);
 const mapRef = useRef<MapLibreMap | null>(null);
 const vertexMarkersRef = useRef<Marker[]>([]);
 const propsRef = useRef({ features, draft, tool, selectedFeatureId, editingFeatureId, onMapClick, onFeatureClick, onFeatureContext, onMapContext, onMoveVertex, onFinishDrawing, onViewChange, onControllerChange });
 const hoverRef = useRef<MapLocation | null>(null);
 const [loadIssue, setLoadIssue] = useState('');
 const [mapReady, setMapReady] = useState(false);
 propsRef.current = { features, draft, tool, selectedFeatureId, editingFeatureId, onMapClick, onFeatureClick, onFeatureContext, onMapContext, onMoveVertex, onFinishDrawing, onViewChange, onControllerChange };

 useEffect(() => {
  const container = containerRef.current;
  if (!container) return;
  registerPmtilesProtocol();
  const map = new MapLibreMap({
   container,
   style: {
    version: 8,
    sources: {
     satellite: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri and partners' },
    },
    layers: [{ id: 'satellite', type: 'raster', source: 'satellite' }],
    projection: { type: 'globe' },
   },
   center: [center[1], center[0]],
   zoom: Math.max(2, Math.min(18, zoom)),
   pitch: 55,
   maxPitch: 75,
   maxZoom: 18,
  });
  mapRef.current = map;
  const controller: Globe3DController = {
   flyTo: (target, nextZoom) => map.flyTo({ center: [target[1], target[0]], zoom: nextZoom, pitch: 55, duration: 450 }),
   fitBounds: (bounds, options) => map.fitBounds(bounds, { padding: options?.padding ?? 64, maxZoom: options?.maxZoom ?? 17, duration: 450 }),
   zoomIn: () => map.zoomIn({ duration: 250 }),
   zoomOut: () => map.zoomOut({ duration: 250 }),
  };
  onControllerChange?.(controller);

  const enableOpenFreeMapFallback = () => {
   if (map.getLayer(BUILDING_LAYER)) map.setLayoutProperty(BUILDING_LAYER, 'visibility', 'none');
   if (map.getLayer(BUILDING_PART_LAYER)) map.setLayoutProperty(BUILDING_PART_LAYER, 'visibility', 'none');
   if (map.getLayer(BUILDING_FALLBACK_LAYER)) map.setLayoutProperty(BUILDING_FALLBACK_LAYER, 'visibility', 'visible');
  };

  map.on('load', () => {
   try {
    map.addSource('elevation', { type: 'raster-dem', tiles: [terrainUrl], tileSize: 256, minzoom: 0, maxzoom: 15, encoding: 'terrarium', attribution: 'Elevation © Mapzen, AWS Terrain Tiles' });
    map.setTerrain({ source: 'elevation', exaggeration: 1.25 });
   } catch (error) {
    console.warn('Could not enable terrain:', error);
    setLoadIssue('O relevo não carregou; exibindo o satélite.');
   }

   try {
    map.addSource(BUILDING_FALLBACK_SOURCE, {
     type: 'vector',
     url: 'https://tiles.openfreemap.org/planet',
     attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">© OpenMapTiles</a> · dados do <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    });
    map.addLayer({
     id: BUILDING_FALLBACK_LAYER,
     type: 'fill-extrusion',
     source: BUILDING_FALLBACK_SOURCE,
     'source-layer': 'building',
     minzoom: 13,
     filter: ['!=', ['get', 'hide_3d'], true],
     layout: { visibility: 'none' },
     paint: {
      'fill-extrusion-color': ['to-color', ['coalesce', ['get', 'roof_colour'], ['get', 'roof_color'], ['get', 'roof:colour'], ['get', 'roof:color'], ['get', 'facade_colour'], ['get', 'facade_color'], ['get', 'building:colour'], ['get', 'building:color'], ['get', 'colour'], ['get', 'color']], '#ffffff'],
      'fill-extrusion-base': ['to-number', ['get', 'render_min_height'], 0],
      'fill-extrusion-height': ['max', 3, ['to-number', ['get', 'render_height'], 3]],
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
     },
    });
   } catch (error) {
    console.warn('Could not enable OpenFreeMap building fallback:', error);
   }

   try {
    map.addSource(BUILDING_SOURCE, {
     type: 'vector',
     url: BUILDING_ARCHIVE_URL,
     attribution: '<a href="https://docs.overturemaps.org/attribution/" target="_blank">© Overture Maps Foundation</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a>',
    });
    map.addLayer({
     id: BUILDING_LAYER,
     type: 'fill-extrusion',
     source: BUILDING_SOURCE,
     'source-layer': 'building',
     minzoom: 11,
     filter: ['all', ['!=', ['get', 'is_underground'], true], ['!=', ['get', 'has_parts'], true]],
     paint: {
      'fill-extrusion-color': ['to-color', ['coalesce', ['get', 'roof_color'], ['get', 'roof_colour'], ['get', 'roof:colour'], ['get', 'roof:color'], ['get', 'facade_color'], ['get', 'facade_colour'], ['get', 'building:colour'], ['get', 'building:color'], ['get', 'colour'], ['get', 'color']], '#ffffff'],
      'fill-extrusion-base': ['max', 0, ['to-number', ['get', 'min_height'], ['*', ['to-number', ['get', 'min_floor'], 0], 3]]],
      'fill-extrusion-height': ['max', 3, ['to-number', ['get', 'height'], ['*', ['to-number', ['get', 'num_floors'], 1], 3]]],
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
     },
    });
    map.addLayer({
     id: BUILDING_PART_LAYER,
     type: 'fill-extrusion',
     source: BUILDING_SOURCE,
     'source-layer': 'building_part',
     minzoom: 11,
     filter: ['!=', ['get', 'is_underground'], true],
     paint: {
      'fill-extrusion-color': ['to-color', ['coalesce', ['get', 'roof_color'], ['get', 'roof_colour'], ['get', 'roof:colour'], ['get', 'roof:color'], ['get', 'facade_color'], ['get', 'facade_colour'], ['get', 'building:colour'], ['get', 'building:color'], ['get', 'colour'], ['get', 'color']], '#ffffff'],
      'fill-extrusion-base': ['max', 0, ['to-number', ['get', 'min_height'], ['*', ['to-number', ['get', 'min_floor'], 0], 3]]],
      'fill-extrusion-height': ['max', 3, ['to-number', ['get', 'height'], ['*', ['to-number', ['get', 'num_floors'], 1], 3]]],
      'fill-extrusion-opacity': 1,
      'fill-extrusion-vertical-gradient': true,
     },
    });
   } catch (error) {
    console.warn('Could not enable global 3D buildings:', error);
    setLoadIssue('Edificações globais indisponíveis; exibindo a camada alternativa.');
    enableOpenFreeMapFallback();
   }

   map.addSource(FEATURE_SOURCE, { type: 'geojson', data: featureCollection(propsRef.current.features, propsRef.current.selectedFeatureId) });
   map.addLayer({
    id: 'operational-feature-fill', type: 'fill', source: FEATURE_SOURCE,
    filter: ['==', ['geometry-type'], 'Polygon'],
    paint: {
     'fill-color': ['coalesce', ['get', 'fillColor'], ['get', 'lotColor'], '#e9a405'],
     'fill-opacity': ['coalesce', ['get', 'fillOpacity'], 0.2],
    },
   });
   map.addLayer({
    id: 'operational-feature-line', type: 'line', source: FEATURE_SOURCE,
    filter: ['any', ['==', ['geometry-type'], 'Polygon'], ['==', ['geometry-type'], 'LineString']],
    paint: {
     'line-color': ['coalesce', ['get', 'strokeColor'], ['get', 'lotColor'], '#27354b'],
     'line-width': ['case', ['==', ['get', '__selected'], true], 4, ['max', 1, ['to-number', ['coalesce', ['get', 'lineWeight'], ['get', 'weight'], 3]]]],
    },
   });
   map.addLayer({
    id: 'operational-feature-points', type: 'circle', source: FEATURE_SOURCE,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
     'circle-radius': ['case', ['==', ['get', '__selected'], true], 8, 6],
     'circle-color': ['case', ['==', ['get', 'hasMonument'], true], '#ef4b5b', '#16a34a'],
     'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
    },
   });
   map.addSource(DRAFT_SOURCE, { type: 'geojson', data: draftCollection(propsRef.current.draft, null) });
   map.addLayer({ id: 'operational-draft-fill', type: 'fill', source: DRAFT_SOURCE, filter: ['==', ['get', 'kind'], 'draft-area'], paint: { 'fill-color': '#f8bc24', 'fill-opacity': 0.22 } });
   map.addLayer({ id: 'operational-draft-line', type: 'line', source: DRAFT_SOURCE, filter: ['==', ['get', 'kind'], 'draft-line'], paint: { 'line-color': '#2160cb', 'line-width': 3, 'line-dasharray': [2, 1.4] } });
   map.addLayer({ id: 'operational-draft-points', type: 'circle', source: DRAFT_SOURCE, filter: ['==', ['get', 'kind'], 'draft-point'], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#2160cb', 'circle-stroke-width': 2 } });
   setMapReady(true);
  });
  map.on('moveend', () => {
   const point = map.getCenter();
   propsRef.current.onViewChange([point.lat, point.lng], map.getZoom());
  });
  map.on('mousemove', event => {
   if (propsRef.current.tool !== 'polygon') return;
   const { draft: points } = propsRef.current;
   const location: MapLocation = [event.lngLat.lat, event.lngLat.lng];
   const first = points[0];
   if (points.length >= 3 && first) {
    const firstPixel = map.project([first[1], first[0]]);
    hoverRef.current = Math.hypot(event.point.x - firstPixel.x, event.point.y - firstPixel.y) <= 14 ? first : location;
   } else hoverRef.current = location;
   const source = map.getSource(DRAFT_SOURCE) as GeoJSONSource | undefined;
   source?.setData(draftCollection(points, points.length ? hoverRef.current : null));
  });
  map.on('mouseout', () => {
   hoverRef.current = null;
   const source = map.getSource(DRAFT_SOURCE) as GeoJSONSource | undefined;
   source?.setData(draftCollection(propsRef.current.draft, null));
  });
  map.on('click', event => {
   const current = propsRef.current;
   const location: MapLocation = [event.lngLat.lat, event.lngLat.lng];
   if (current.tool === 'polygon') {
    const first = current.draft[0];
    if (current.draft.length >= 3 && first) {
     const firstPixel = map.project([first[1], first[0]]);
     if (Math.hypot(event.point.x - firstPixel.x, event.point.y - firstPixel.y) <= 14) {
      current.onFinishDrawing();
      return;
     }
    }
    current.onMapClick(location);
    return;
   }
   if (current.tool !== 'pan') return;
   const hit = map.queryRenderedFeatures(event.point, { layers: HIT_LAYERS })[0];
   const featureId = String(hit?.properties?.__mapFeatureId ?? hit?.id ?? '');
   if (featureId) current.onFeatureClick(featureId);
   else current.onMapClick(location);
  });
  map.on('dblclick', event => {
   if (propsRef.current.tool !== 'polygon') return;
   event.preventDefault();
   propsRef.current.onFinishDrawing();
  });
  map.on('contextmenu', event => {
   event.preventDefault();
   const current = propsRef.current;
   const location: MapLocation = [event.lngLat.lat, event.lngLat.lng];
   const point: PixelPoint = [event.point.x, event.point.y];
   const hit = map.queryRenderedFeatures(event.point, { layers: HIT_LAYERS })[0];
   const featureId = String(hit?.properties?.__mapFeatureId ?? hit?.id ?? '');
   if (featureId) current.onFeatureContext(featureId, location, point);
   else current.onMapContext(location, point);
  });
  map.on('error', event => {
   if (!event.error) return;
   console.warn('MapLibre tile or terrain error:', event.error.message);
   const sourceId = 'sourceId' in event && typeof event.sourceId === 'string' ? event.sourceId : undefined;
   if (!sourceId && /worker failed to load/i.test(event.error.message)) {
    setLoadIssue('Não foi possível iniciar o renderizador 3D. Recarregue a página e tente novamente.');
    return;
   }
   if (sourceId === BUILDING_SOURCE) {
    console.warn('Global building tiles failed; using OpenFreeMap fallback:', event.error.message);
    setLoadIssue('Camada global de edifícios indisponível; exibindo a camada alternativa.');
    enableOpenFreeMapFallback();
    return;
   }
   const source = sourceId === 'elevation' ? 'Relevo' : sourceId === BUILDING_FALLBACK_SOURCE ? 'Edificações 3D alternativas' : sourceId || 'Mapa';
   setLoadIssue(`${source}: ${event.error.message}`);
  });
  const observer = new ResizeObserver(() => map.resize());
  observer.observe(container);

  return () => {
   observer.disconnect();
   vertexMarkersRef.current.forEach(marker => marker.remove());
   vertexMarkersRef.current = [];
   propsRef.current.onControllerChange?.(null);
   map.remove();
   mapRef.current = null;
   setMapReady(false);
  };
 // MapLibre is created once; event handlers read the latest props through propsRef.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 useEffect(() => {
  if (!mapReady) return;
  const source = mapRef.current?.getSource(FEATURE_SOURCE) as GeoJSONSource | undefined;
  source?.setData(featureCollection(features, selectedFeatureId));
 }, [features, mapReady, selectedFeatureId]);

 useEffect(() => {
  if (!mapReady) return;
  hoverRef.current = null;
  const map = mapRef.current;
  const source = map?.getSource(DRAFT_SOURCE) as GeoJSONSource | undefined;
  source?.setData(draftCollection(draft, null));
  if (map) {
   if (tool === 'polygon') map.doubleClickZoom.disable();
   else map.doubleClickZoom.enable();
   map.getCanvas().style.cursor = tool === 'polygon' ? 'crosshair' : '';
  }
 }, [draft, mapReady, tool]);

 useEffect(() => {
  const map = mapRef.current;
  vertexMarkersRef.current.forEach(marker => marker.remove());
  vertexMarkersRef.current = [];
  if (!map || !mapReady || !editingFeatureId) return;
  const selected = features.find(feature => String(feature.id) === editingFeatureId);
  if (!selected || selected.geometry.type !== 'Polygon' || selected.properties?.locked === true) return;
  const raw = selected.geometry.coordinates[0] ?? [];
  const ring = raw.map(position => [...position]);
  if (ring.length > 1 && ring[0][0] === ring.at(-1)?.[0] && ring[0][1] === ring.at(-1)?.[1]) ring.pop();
  ring.forEach((position, index) => {
   const handle = document.createElement('button');
   handle.type = 'button';
   handle.className = 'map-globe-vertex-handle';
   handle.setAttribute('aria-label', `Arrastar vértice V-${String(index + 1).padStart(2, '0')}`);
   handle.title = `V-${String(index + 1).padStart(2, '0')} · arraste para editar`;
   handle.addEventListener('click', event => event.stopPropagation());
   handle.addEventListener('contextmenu', event => event.stopPropagation());
   const marker = new Marker({ element: handle, anchor: 'center', draggable: true })
    .setLngLat([position[0], position[1]])
    .addTo(map);
   marker.on('drag', () => {
    const current = propsRef.current;
    const coordinate = marker.getLngLat();
    const updated = current.features.map(feature => String(feature.id) === editingFeatureId
     ? moveExteriorVertex(feature, index, [coordinate.lng, coordinate.lat])
     : feature);
    const source = map.getSource(FEATURE_SOURCE) as GeoJSONSource | undefined;
    source?.setData(featureCollection(updated, current.selectedFeatureId));
   });
   marker.on('dragend', () => {
    const coordinate = marker.getLngLat();
    propsRef.current.onMoveVertex(editingFeatureId, index, [coordinate.lng, coordinate.lat]);
   });
   vertexMarkersRef.current.push(marker);
  });
  return () => {
   vertexMarkersRef.current.forEach(marker => marker.remove());
   vertexMarkersRef.current = [];
  };
 }, [editingFeatureId, features, mapReady]);

 return (
  <>
   <div className="map-globe-frame">
    <div
     ref={containerRef}
     className="map-globe-3d"
     role="application"
     aria-label="Mapa 3D com satélite, relevo e edificações"
    />
   </div>
   {loadIssue && <div className="map-globe-error" role="status">{loadIssue}</div>}
  </>
 );
}
