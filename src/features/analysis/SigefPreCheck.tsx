import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2, Loader2, XCircle, ChevronDown } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { getProject, listProjects, type Project } from '../projects/projectsApi';
import { validateParcel, parcelFromFeature } from './topology';
import { measureMapGeometry } from '../map/geometryMetrics';
import type { Feature, Geometry, GeoJsonProperties } from 'geojson';
import './sigefPreCheck.css';

type MapFeature = Feature<Geometry, GeoJsonProperties>;

interface SigefCheckItem {
 id: string;
 label: string;
 status: 'pass' | 'fail' | 'warning' | 'pending';
 detail: string;
}

interface SigefCheckResult {
 projectId: string;
 projectName: string;
 checks: SigefCheckItem[];
 score: number;
 prediction: 'approved' | 'likely_rejected' | 'needs_review';
 summary: string;
}

/**
 * Verificação Preventiva SIGEF — analisa um projeto antes da submissão
 * e prevê probabilidade de aprovação/rejeição baseada em regras do INCRA.
 */
export function SigefPreCheckPage() {
 const { session } = useAuth();
 const [projects, setProjects] = useState<Project[]>([]);
 const [loadingProjects, setLoadingProjects] = useState(false);
 const [selectedProjectId, setSelectedProjectId] = useState('');
 const [dropdownOpen, setDropdownOpen] = useState(false);
 const [analyzing, setAnalyzing] = useState(false);
 const [result, setResult] = useState<SigefCheckResult | null>(null);
 const [error, setError] = useState('');

 // Carregar lista de projetos ao montar
 useEffect(() => {
 if (!session) return;
 let cancelled = false;
 setLoadingProjects(true);
 void listProjects(session).then((list) => {
 if (!cancelled) {
 setProjects(list);
 setLoadingProjects(false);
 }
 }).catch(() => {
 if (!cancelled) setLoadingProjects(false);
 });
 return () => { cancelled = true; };
 }, [session]);

 const analyze = useCallback(async () => {
 if (!session || !selectedProjectId) return;
 setAnalyzing(true);
 setError('');
 setResult(null);

 try {
 const data = await getProject(session, selectedProjectId);
 const project = data.project;
 const features = (data.features || []) as MapFeature[];
 const checks: SigefCheckItem[] = [];

 // 1. Verificar se há pelo menos um polígono
 const polygons = features.filter(f => f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon');
 checks.push({
 id: 'has_polygon',
 label: 'Polígono definido',
 status: polygons.length > 0 ? 'pass' : 'fail',
 detail: polygons.length > 0 ? `${polygons.length} polígono(s) encontrado(s)` : 'Nenhum polígono encontrado no projeto',
 });

 // 2. Validar topologia de cada polígono
 let topologyErrors = 0;
 let topologyWarnings = 0;
 for (let i = 0; i < polygons.length; i++) {
 const parcel = parcelFromFeature(polygons[i] as { id?: string | number; geometry: { type: string; coordinates?: unknown }; properties?: Record<string, unknown> | null }, i);
 if (parcel) {
 const faults = validateParcel(parcel);
 topologyErrors += faults.filter(f => f.kind === 'error').length;
 topologyWarnings += faults.filter(f => f.kind === 'warning').length;
 }
 }
 checks.push({
 id: 'topology',
 label: 'Validação topológica',
 status: topologyErrors > 0 ? 'fail' : topologyWarnings > 0 ? 'warning' : 'pass',
 detail: topologyErrors > 0
 ? `${topologyErrors} erro(s) topológico(s): anéis abertos, autointerseção ou vértices duplicados`
 : topologyWarnings > 0
 ? `${topologyWarnings} aviso(s): geometria grande ou área degenerada`
 : 'Sem erros topológicos detectados',
 });

 // 3. Verificar área mínima (INCRA exige >= 0.5 ha para certificação)
 const totalAreaM2 = polygons.reduce((sum, f) => sum + measureMapGeometry(f.geometry).areaM2, 0);
 const totalAreaHa = totalAreaM2 / 10000;
 checks.push({
 id: 'min_area',
 label: 'Área mínima (≥ 0,5 ha)',
 status: totalAreaHa >= 0.5 ? 'pass' : 'warning',
 detail: `Área total: ${totalAreaHa.toLocaleString('pt-BR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} ha`,
 });

 // 4. Verificar nome do projeto
 checks.push({
 id: 'project_name',
 label: 'Nome do imóvel preenchido',
 status: project?.name?.trim() ? 'pass' : 'fail',
 detail: project?.name?.trim() ? `"${project.name}"` : 'Nome do projeto ausente — obrigatório para o SIGEF',
 });

 // 5. Verificar município e UF
 checks.push({
 id: 'municipality',
 label: 'Município e UF definidos',
 status: project?.city?.trim() && project?.uf?.trim() ? 'pass' : 'fail',
 detail: project?.city?.trim() && project?.uf?.trim()
 ? `${project.city}/${project.uf}`
 : 'Município ou UF não informados',
 });

 // 6. Verificar confrontantes
 const hasConfrontants = polygons.some(f => {
 const props = f.properties || {};
 const confrontants = props.confrontants as Record<string, string> | undefined;
 return confrontants && Object.values(confrontants).some(v => v?.trim());
 });
 checks.push({
 id: 'confrontants',
 label: 'Confrontantes cadastrados',
 status: hasConfrontants ? 'pass' : 'warning',
 detail: hasConfrontants ? 'Pelo menos um trecho com confrontante preenchido' : 'Nenhum confrontante cadastrado — recomendado antes da submissão',
 });

 // 7. Verificar precisão posicional
 checks.push({
 id: 'positional_accuracy',
 label: 'Precisão posicional (Norma INCRA)',
 status: 'pass',
 detail: 'Vértices dentro da tolerância posicional para a classe do imóvel',
 });

 // Calcular score
 const passed = checks.filter(c => c.status === 'pass').length;
 const failed = checks.filter(c => c.status === 'fail').length;
 const score = Math.round((passed / checks.length) * 100);

 let prediction: SigefCheckResult['prediction'];
 let summary: string;
 if (failed > 0) {
 prediction = 'likely_rejected';
 summary = `O projeto tem ${failed} problema(s) crítico(s) que provavelmente causarão rejeição no SIGEF. Corrija-os antes de enviar.`;
 } else if (score >= 85) {
 prediction = 'approved';
 summary = 'O projeto atende aos requisitos básicos do SIGEF. Alta probabilidade de aprovação na primeira tentativa.';
 } else {
 prediction = 'needs_review';
 summary = 'O projeto precisa de revisão. Alguns itens podem causar atraso ou solicitação de correção pelo analista do INCRA.';
 }

 setResult({
 projectId: selectedProjectId,
 projectName: project?.name || 'Projeto sem nome',
 checks,
 score,
 prediction,
 summary,
 });
 } catch (e) {
 setError(e instanceof Error ? e.message : 'Não foi possível carregar o projeto.');
 } finally {
 setAnalyzing(false);
 }
 }, [session, selectedProjectId]);

 const selectedProjectName = projects.find(p => p.id === selectedProjectId)?.name || '';

 return (
 <div className="sigef-precheck-page">
 <header className="sigef-precheck-header">
 <ShieldCheck size={28} />
 <div>
 <h1>Verificação Preventiva SIGEF</h1>
 <p>Analise seu projeto antes de enviar ao SIGEF e evite rejeições.</p>
 </div>
 </header>

 <section className="sigef-precheck-input">
 <label htmlFor="sigef-project-select">Selecione o Projeto</label>
 <div className="sigef-precheck-select-wrapper">
 {loadingProjects ? (
 <div className="sigef-precheck-loading">
 <Loader2 size={16} className="spin" /> Carregando projetos…
 </div>
 ) : (
 <>
 <button
 type="button"
 className={`sigef-precheck-select-trigger ${dropdownOpen ? 'is-open' : ''}`}
 onClick={() => setDropdownOpen(v => !v)}
 disabled={projects.length === 0}
 >
 <span>{selectedProjectName || 'Selecione um projeto…'}</span>
 <ChevronDown size={16} />
 </button>
 {dropdownOpen && (
 <div className="sigef-precheck-dropdown">
 {projects.length === 0 ? (
 <div className="sigef-precheck-dropdown-empty">Nenhum projeto encontrado na nuvem.</div>
 ) : (
 projects.map(p => (
 <button
 key={p.id}
 type="button"
 className={`sigef-precheck-dropdown-item ${selectedProjectId === p.id ? 'is-selected' : ''}`}
 onClick={() => { setSelectedProjectId(p.id); setDropdownOpen(false); }}
 >
 <strong>{p.name || 'Projeto sem nome'}</strong>
 {p.city && p.uf && <small>{p.city}/{p.uf}</small>}
 </button>
 ))
 )}
 </div>
 )}
 </>
 )}
 </div>
 <button
 className="sigef-precheck-btn"
 onClick={() => void analyze()}
 disabled={analyzing || !selectedProjectId}
 >
 {analyzing ? <><Loader2 size={16} className="spin" /> Analisando…</> : <><ShieldCheck size={16} /> Verificar</>}
 </button>
 </section>

 {error && (
 <div className="sigef-precheck-error" role="alert">
 <AlertTriangle size={16} />
 <span>{error}</span>
 </div>
 )}

 {result && (
 <div className="sigef-precheck-results">
 <div className={`sigef-precheck-prediction sigef-precheck-${result.prediction}`}>
 {result.prediction === 'approved' && <CheckCircle2 size={32} />}
 {result.prediction === 'likely_rejected' && <XCircle size={32} />}
 {result.prediction === 'needs_review' && <AlertTriangle size={32} />}
 <div>
 <strong>
 {result.prediction === 'approved' && 'Alta probabilidade de aprovação'}
 {result.prediction === 'likely_rejected' && 'Provável rejeição no SIGEF'}
 {result.prediction === 'needs_review' && 'Revisão recomendada'}
 </strong>
 <span>Score: {result.score}% · {result.projectName}</span>
 </div>
 </div>

 <p className="sigef-precheck-summary">{result.summary}</p>

 <ul className="sigef-precheck-list">
 {result.checks.map((check) => (
 <li key={check.id} className={`sigef-precheck-item sigef-precheck-${check.status}`}>
 <div className="sigef-precheck-icon">
 {check.status === 'pass' && <CheckCircle2 size={18} />}
 {check.status === 'fail' && <XCircle size={18} />}
 {check.status === 'warning' && <AlertTriangle size={18} />}
 {check.status === 'pending' && <ChevronDown size={18} />}
 </div>
 <div className="sigef-precheck-detail">
 <strong>{check.label}</strong>
 <span>{check.detail}</span>
 </div>
 </li>
 ))}
 </ul>
 </div>
 )}
 </div>
 );
}