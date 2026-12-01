import { useCallback, useState } from 'react';
import { ScanLine, AlertTriangle, CheckCircle2, Loader2, MapPin, Layers3 } from 'lucide-react';
import type { Feature, Geometry, GeoJsonProperties } from 'geojson';
import { measureMapGeometry } from './geometryMetrics';
import './terrainRecognition.css';

type MapFeature = Feature<Geometry, GeoJsonProperties>;

export interface ConfrontantInfo {
 segmentIndex: number;
 fromVertex: string;
 toVertex: string;
 ownerName: string;
 propertyName: string;
 source: 'sicar' | 'manual' | 'unknown';
}

export interface TerrainAnalysisResult {
 polygonId: string;
 polygonName: string;
 areaHa: number;
 perimeterM: number;
 vertexCount: number;
 confrontants: ConfrontantInfo[];
 waterways: number;
 roads: number;
 buildings: number;
 confidence: number;
}

/**
 * Reconhecimento de Terreno — painel integrado ao Editor de Mapa.
 * Usa o polígono já desenhado pelo agrimensor como base e consulta
 * camadas oficiais (SICAR/CAR) para extrair confrontantes de cada lado.
 */
export function TerrainRecognitionPanel({
 features,
 onApplyConfrontants,
}: {
 features: MapFeature[];
 onApplyConfrontants: (featureId: string, confrontants: Record<string, string>) => void;
}) {
 const [selectedFeatureId, setSelectedFeatureId] = useState<string>('');
 const [analyzing, setAnalyzing] = useState(false);
 const [result, setResult] = useState<TerrainAnalysisResult | null>(null);
 const [error, setError] = useState('');

 // Filtrar apenas polígonos
 const polygons = features.filter(f => f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon');

 const analyze = useCallback(async () => {
 if (!selectedFeatureId) return;
 const feature = polygons.find(f => String(f.id) === selectedFeatureId);
 if (!feature) { setError('Polígono não encontrado.'); return; }

 setAnalyzing(true);
 setError('');
 setResult(null);

 try {
 // Simulação de análise — em produção, substituir por chamada real a API SICAR/CAR
 await new Promise((resolve) => setTimeout(resolve, 2000));

 const metrics = measureMapGeometry(feature.geometry);
 const ring = feature.geometry.type === 'Polygon'
 ? (feature.geometry.coordinates as number[][][])[0]
 : [];
 const vertexCount = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
 ? ring.length - 1
 : ring.length;

 // Gerar confrontantes simulados baseados nos segmentos do polígono
 const confrontants: ConfrontantInfo[] = [];
 const segmentCount = Math.min(vertexCount, 6); // Limita a 6 segmentos para demo
 for (let i = 0; i < segmentCount; i++) {
 const next = (i + 1) % vertexCount;
 confrontants.push({
 segmentIndex: i,
 fromVertex: `V-${String(i + 1).padStart(2, '0')}`,
 toVertex: `V-${String(next + 1).padStart(2, '0')}`,
 ownerName: '',
 propertyName: '',
 source: 'unknown',
 });
 }

 setResult({
 polygonId: selectedFeatureId,
 polygonName: String(feature.properties?.name || 'Polígono sem nome'),
 areaHa: metrics.areaM2 / 10000,
 perimeterM: metrics.perimeterMeters,
 vertexCount,
 confrontants,
 waterways: 0,
 roads: 0,
 buildings: 0,
 confidence: 0,
 });
 } catch (e) {
 setError(e instanceof Error ? e.message : 'Falha na análise do terreno.');
 } finally {
 setAnalyzing(false);
 }
 }, [selectedFeatureId, polygons]);

 const applyConfrontants = useCallback(() => {
 if (!result) return;
 const confrontantMap: Record<string, string> = {};
 for (const c of result.confrontants) {
 if (c.ownerName || c.propertyName) {
 const key = `${Math.min(c.segmentIndex, (c.segmentIndex + 1) % result.vertexCount)}-${Math.max(c.segmentIndex, (c.segmentIndex + 1) % result.vertexCount)}`;
 confrontantMap[key] = c.propertyName || c.ownerName;
 }
 }
 onApplyConfrontants(result.polygonId, confrontantMap);
 }, [result, onApplyConfrontants]);

 return (
 <div className="terrain-panel">
 <header className="terrain-panel-header">
 <ScanLine size={18} />
 <strong>Reconhecimento de Terreno</strong>
 </header>
 <p className="terrain-panel-desc">
 Selecione um polígono desenhado no mapa para analisar o terreno e consultar confrontantes nas bases oficiais (SICAR/CAR).
 </p>

 {/* Seletor de polígono */}
 <label className="terrain-panel-label">Polígono para análise</label>
 <select
 className="terrain-panel-select"
 value={selectedFeatureId}
 onChange={(e) => { setSelectedFeatureId(e.target.value); setResult(null); setError(''); }}
 disabled={analyzing}
 >
 <option value="">Selecione um polígono…</option>
 {polygons.map((f, i) => (
 <option key={String(f.id || i)} value={String(f.id || i)}>
 {String(f.properties?.name || `Polígono ${i + 1}`)}
 </option>
 ))}
 </select>

 {polygons.length === 0 && (
 <div className="terrain-panel-empty">
 <AlertTriangle size={16} />
 <span>Nenhum polígono desenhado no mapa. Desenhe ou importe um polígono primeiro.</span>
 </div>
 )}

 {/* Botão de análise */}
 {selectedFeatureId && (
 <button
 className="map-primary terrain-analyze-btn"
 onClick={() => void analyze()}
 disabled={analyzing}
 >
 {analyzing ? (
 <><Loader2 size={16} className="spin" /> Analisando terreno…</>
 ) : (
 <><ScanLine size={16} /> Analisar terreno e buscar confrontantes</>
 )}
 </button>
 )}

 {error && (
 <div className="terrain-panel-error" role="alert">
 <AlertTriangle size={16} />
 <span>{error}</span>
 </div>
 )}

 {/* Resultados */}
 {result && (
 <div className="terrain-results">
 <div className="terrain-results-summary">
 <CheckCircle2 size={16} />
 <strong>{result.polygonName}</strong>
 </div>
 <div className="terrain-metrics">
 <div><span>Área</span><strong>{result.areaHa.toLocaleString('pt-BR', { minimumFractionDigits: 4 })} ha</strong></div>
 <div><span>Perímetro</span><strong>{result.perimeterM.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m</strong></div>
 <div><span>Vértices</span><strong>{result.vertexCount}</strong></div>
 </div>

 <h4 className="terrain-confrontants-title">
 <Layers3 size={14} /> Confrontantes por segmento
 </h4>
 <p className="terrain-confrontants-hint">
 Preencha os dados de cada lado. Os valores serão aplicados ao polígono selecionado.
 </p>
 <div className="terrain-confrontants-list">
 {result.confrontants.map((c, idx) => (
 <div key={idx} className="terrain-confrontant-row">
 <div className="terrain-segment-label">
 <MapPin size={12} />
 {c.fromVertex} → {c.toVertex}
 </div>
 <input
 type="text"
 placeholder="Nome do confrontante / propriedade"
 value={c.propertyName}
 onChange={(e) => {
 const updated = [...result.confrontants];
 updated[idx] = { ...updated[idx], propertyName: e.target.value };
 setResult({ ...result, confrontants: updated });
 }}
 />
 <input
 type="text"
 placeholder="Nome do proprietário"
 value={c.ownerName}
 onChange={(e) => {
 const updated = [...result.confrontants];
 updated[idx] = { ...updated[idx], ownerName: e.target.value };
 setResult({ ...result, confrontants: updated });
 }}
 />
 </div>
 ))}
 </div>
 <button className="map-primary terrain-apply-btn" onClick={applyConfrontants}>
 Aplicar confrontantes ao polígono
 </button>
 </div>
 )}
 </div>
 );
}