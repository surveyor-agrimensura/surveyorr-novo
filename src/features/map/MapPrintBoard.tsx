import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import type { Feature } from 'geojson';
import { X, Printer, Compass } from 'lucide-react';
import { measureMapGeometry } from './geometryMetrics';
import { polygonPrintCoordinates, printFeatureName, type PrintMapFeature } from './mapPrintData';

type MapFeature = PrintMapFeature;
const satellite = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

function northArrow() {
  return <div className="map-print-north" aria-label="Norte para cima"><span>N</span><Compass size={34} strokeWidth={1.8} /></div>;
}

export function MapPrintBoard({ feature, onClose }: { feature: MapFeature; onClose: () => void }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const prepareMapForPrint = useRef<() => void>(() => {});
  const printReady = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const coords = polygonPrintCoordinates(feature);
  const metrics = measureMapGeometry(feature.geometry);
  const name = printFeatureName(feature);

  const startPrint = () => {
    const previousTitle = document.title;
    document.title = `Prancha técnica - ${name}`;
    prepareMapForPrint.current();
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      window.print();
      window.setTimeout(() => { document.title = previousTitle; }, 800);
    }));
  };

  useEffect(() => {
    const element = mapElement.current;
    if (!element) return;
    let disposed = false;
    let settled = false;
    const map = L.map(element, { zoomControl: false, attributionControl: false, preferCanvas: false, zoomSnap: 0.1 });
    mapRef.current = map;
    const boundary = L.geoJSON(feature as Feature, {
      interactive: false,
      style: { color: '#075ec7', weight: 3, opacity: 1, fillColor: '#2484ec', fillOpacity: 0.18 },
    }).addTo(map);
    const bounds = boundary.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds.pad(0.24), { maxZoom: 18, animate: false });
    else map.setView([-12.99, -39.6], 13, { animate: false });
    prepareMapForPrint.current = () => {
      map.invalidateSize({ animate: false, pan: false });
      if (bounds.isValid()) map.fitBounds(bounds.pad(0.24), { maxZoom: 18, animate: false });
    };

    L.control.scale({ imperial: false, metric: true, maxWidth: 140, position: 'bottomleft' }).addTo(map);
    const tiles = L.tileLayer(satellite, { maxZoom: 20, maxNativeZoom: 19, attribution: 'Imagens © Esri e parceiros' });
    const finish = () => {
      if (disposed || settled) return;
      settled = true;
      setLoading(false);
      window.setTimeout(() => {
        if (!disposed && !printReady.current) {
          printReady.current = true;
          startPrint();
        }
      }, 250);
    };
    tiles.on('load', finish);
    tiles.on('tileerror', () => {
      if (!disposed) setError('Algumas imagens não carregaram. A prancha pode ser impressa com lacunas no mapa.');
    });
    tiles.addTo(map);
    const timeout = window.setTimeout(() => {
      if (!disposed && !settled) {
        setLoading(false);
        setError('O mapa de satélite demorou a carregar. Tente novamente quando a conexão estiver disponível.');
      }
    }, 15000);
    const frame = window.requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      window.cancelAnimationFrame(frame);
      tiles.off('load', finish);
      prepareMapForPrint.current = () => {};
      map.remove();
      mapRef.current = null;
    };
  }, [feature]);

  useEffect(() => {
    const finish = () => onClose();
    window.addEventListener('afterprint', finish);
    return () => window.removeEventListener('afterprint', finish);
  }, [onClose]);

  const hectares = (metrics.areaM2 / 10_000).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  const perimeter = metrics.perimeterMeters.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  return <div className="map-print-overlay" role="dialog" aria-modal="true" aria-label="Pré-visualização da prancha técnica">
    <div className="map-print-actions" role="group" aria-label="Ações de impressão">
      <span>{loading ? 'Preparando o mapa de satélite…' : error || 'Prancha técnica pronta para imprimir.'}</span>
      <button type="button" onClick={startPrint} disabled={loading}><Printer size={16} /> Imprimir agora</button>
      <button type="button" onClick={onClose} aria-label="Fechar prancha"><X size={17} /> Fechar</button>
    </div>
    <article className="map-print-sheet">
      <section className="map-print-map-panel" aria-label="Mapa com polígono centralizado">
        <div ref={mapElement} className="map-print-leaflet" />
        {northArrow()}
        <div className="map-print-scale">Imagens © Esri e parceiros</div>
      </section>
      <aside className="map-print-info">
        <header className="map-print-brand"><span className="map-print-site"><img src="/brand/logo.png" alt="Logo Surveyor"/><b>loja.surveyorr.com.br</b></span><small>PRANCHA TÉCNICA</small></header>
        <section className="map-print-name"><small>IDENTIFICAÇÃO DO POLÍGONO</small><h1>{name}</h1></section>
        <section className="map-print-coordinates" aria-label="Coordenadas e quantidade de vértices">
          <div className="map-print-coordinate-list">
            <h2>COORDENADAS <small>WGS84 · lat, lon</small></h2>
            <ol>{coords.map(([longitude, latitude], index) => <li key={`${index}-${longitude}-${latitude}`}><span>{String(index + 1).padStart(2, '0')}</span><code>{latitude.toFixed(7)}, {longitude.toFixed(7)}</code></li>)}</ol>
          </div>
          <div className="map-print-vertex-count"><small>VÉRTICES</small><strong>{metrics.vertexCount}</strong></div>
        </section>
        <section className="map-print-measures" aria-label="Área e perímetro">
          <div><small>ÁREA</small><strong>{hectares} <span>ha</span></strong></div>
          <div><small>PERÍMETRO</small><strong>{perimeter} <span>m</span></strong></div>
        </section>
        <footer className="map-print-footer">Coordenadas geográficas · EPSG:4326<br/>Valores calculados da geometria selecionada.</footer>
      </aside>
    </article>
  </div>;
}
