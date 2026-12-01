import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, Building2, CheckCircle2, ClipboardList, Download, FileText, FolderKanban, Grid3X3, Layers, ListChecks, Map, MapPinned, Mountain, PenLine, Ruler, Settings, Signature, Sprout, Table, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RoundLogo } from '../Brand';
import { EnvironmentNotice, ENVIRONMENT_NOTICE_VISIBLE } from './EnvironmentNotice';
import { dispatchGenerationStudioTool, GENERATION_STUDIO_PROJECT_EVENT, GENERATION_STUDIO_SECTION_EVENT, isGenerationStudioProjectSelected, type GenerationStudioProjectEventDetail, type GenerationStudioToolEventDetail } from './generationStudioTools';
import './generation-studio-frame.css';

type StudioIcon = ComponentType<{ size?: number; strokeWidth?: number }>;
type StudioTool = { id: string; label: string; icon: StudioIcon; requiresProject?: boolean };
type GenerationStudioFrameProps = {
  title: string;
  pathname: string;
  headerActions: ReactNode;
  children: ReactNode;
};

const normalizedPath = (path: string) => path.replace(/\/+$/, '') || '/';
const noTools: StudioTool[] = [];
const projectTool: StudioTool = { id: 'project', label: 'Projeto', icon: FolderKanban, requiresProject: false };
const contextualTools: Record<string, StudioTool[]> = {
  '/memorial': [
    projectTool,
    { id: 'data', label: 'Dados do memorial', icon: ClipboardList },
    { id: 'edit', label: 'Editar memorial', icon: FileText },
    { id: 'confrontants', label: 'Editar confrontantes', icon: Users },
    { id: 'signature', label: 'Assinaturas', icon: Signature }
  ],
  '/mapas': [
    projectTool,
    { id: 'map', label: 'Mapa do projeto', icon: Map },
    { id: 'profile', label: 'Perfis e dados altimétricos', icon: Mountain },
    { id: 'signature', label: 'Assinatura do croqui', icon: Signature }
  ],
  '/pranchas': [
    projectTool,
    { id: 'data', label: 'Dados do projeto', icon: ClipboardList },
    { id: 'edit', label: 'Editar prancha', icon: Settings },
    { id: 'sheet', label: 'Prévia da prancha', icon: FileText }
  ],
  '/confrontacao': [
    projectTool,
    { id: 'confrontant', label: 'Dados do confrontante', icon: Users },
    { id: 'boundary', label: 'Trecho confrontado', icon: MapPinned },
    { id: 'letter', label: 'Carta de confrontação', icon: PenLine }
  ],
  '/ods': [
    projectTool,
    { id: 'spreadsheet', label: 'Planilha', icon: Table },
    { id: 'export', label: 'Exportação', icon: Download }
  ],
  '/ambiental': [
    projectTool,
    { id: 'analysis', label: 'Análise ambiental', icon: Sprout },
    { id: 'report', label: 'Relatório', icon: FileText },
    { id: 'signature', label: 'Assinatura', icon: Signature }
  ],
  '/planialtimetria': [
    projectTool,
    { id: 'data', label: 'Dados altimétricos', icon: Mountain },
    { id: 'interpolation', label: 'Interpolação e curvas', icon: Layers },
    { id: 'sheet', label: 'Prancha', icon: FileText }
  ],
  '/perimetro-azimute': [
    projectTool,
    { id: 'data', label: 'Dados do perímetro', icon: Ruler },
    { id: 'sheet', label: 'Prancha', icon: FileText }
  ],
  '/loteamento-reurb': [
    projectTool,
    { id: 'identification', label: 'Identificação do núcleo', icon: Building2 },
    { id: 'layers', label: 'Camadas e quadras', icon: Grid3X3 },
    { id: 'lots', label: 'Lotes e beneficiários', icon: ListChecks },
    { id: 'review', label: 'Revisão e exportação', icon: CheckCircle2 }
  ],
  '/central-lotes': [
    projectTool,
    { id: 'glebes', label: 'Glebas', icon: Layers },
    { id: 'customization', label: 'Personalização', icon: Settings }
  ]
};

export function hasGenerationStudioRail(pathname: string) {
  return Boolean(contextualTools[normalizedPath(pathname)]?.length);
}

export function GenerationStudioFrame({ title, pathname, headerActions, children }: GenerationStudioFrameProps) {
  const activePath = normalizedPath(pathname);
  const tools = contextualTools[activePath] ?? noTools;
  const [activeTool, setActiveTool] = useState(tools[0]?.id ?? '');
  const [hasSelectedProject, setHasSelectedProject] = useState(false);

  useEffect(() => {
    const onProjectSelectionChange = (event: Event) => {
      const detail = (event as CustomEvent<GenerationStudioProjectEventDetail>).detail;
      if (normalizedPath(detail.pathname) === activePath) setHasSelectedProject(detail.selected);
    };
    window.addEventListener(GENERATION_STUDIO_PROJECT_EVENT, onProjectSelectionChange);
    setHasSelectedProject(isGenerationStudioProjectSelected(activePath));
    return () => window.removeEventListener(GENERATION_STUDIO_PROJECT_EVENT, onProjectSelectionChange);
  }, [activePath]);

  useEffect(() => {
    setActiveTool(tools[0]?.id ?? '');
    const onSectionChange = (event: Event) => {
      const detail = (event as CustomEvent<GenerationStudioToolEventDetail>).detail;
      if (normalizedPath(detail.pathname) === activePath) setActiveTool(detail.toolId);
    };
    window.addEventListener(GENERATION_STUDIO_SECTION_EVENT, onSectionChange);
    return () => window.removeEventListener(GENERATION_STUDIO_SECTION_EVENT, onSectionChange);
  }, [activePath, tools]);

  return <>
    <header className="generation-studio-header">
      <Link className="generation-studio-back" to="/" aria-label="Voltar à tela inicial" title="Voltar à tela inicial">
        <ArrowLeft size={18} aria-hidden="true" />
      </Link>
      <Link className="generation-studio-brand" to="/" aria-label="Surveyor, página inicial">
        <RoundLogo className="generation-studio-logo" />
      </Link>
      <span className="generation-studio-divider" aria-hidden="true" />
      <h1>{title}</h1>
      <div className="generation-studio-header-actions">{headerActions}</div>
    </header>

    {ENVIRONMENT_NOTICE_VISIBLE && <div className="generation-studio-notice"><EnvironmentNotice /></div>}

    {tools.length > 0 && <nav className="generation-studio-rail" aria-label={`Ferramentas de ${title}`}>
      {tools.map(tool => {
        const isActive = activeTool === tool.id;
        const isDisabled = tool.requiresProject !== false && !hasSelectedProject;
        const className = `generation-studio-tool${isActive ? ' is-active' : ''}${isDisabled ? ' is-disabled' : ''}`;
        const content = <tool.icon size={18} strokeWidth={1.9} aria-hidden="true" />;
        return <button
          key={tool.id}
          type="button"
          className={className}
          title={isDisabled ? `${tool.label} — selecione um projeto primeiro` : tool.label}
          aria-label={tool.label}
          aria-pressed={isActive}
          aria-disabled={isDisabled}
          disabled={isDisabled}
          onClick={() => {
            if (isDisabled) return;
            dispatchGenerationStudioTool(activePath, tool.id);
          }}
        >{content}</button>;
      })}
    </nav>}

    {children}
  </>;
}
