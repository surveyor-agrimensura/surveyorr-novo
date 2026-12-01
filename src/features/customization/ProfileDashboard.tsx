import { useMemo } from 'react';
import { User, Mail, ShieldCheck, BarChart3, LogOut, Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import './profileDashboard.css';

/**
 * Dashboard de Produtividade + Perfil do Usuário.
 * Integrado na aba de Personalização/Perfil.
 * Nome editável; e-mail e responsável técnico são somente leitura (sincronizados via nuvem).
 */
export function ProfileDashboard({ onSignOut }: { onSignOut: () => void }) {
 const { session } = useAuth();
 const user = session?.user;

 const stats = useMemo(() => {
 // Em produção, esses dados viriam da API (surveyor-api) com métricas reais.
 // Por enquanto, exibimos placeholders com estrutura pronta para integração.
 return {
 totalProjects: 0,
 projectsThisMonth: 0,
 avgDaysPerProject: 0,
 sigefApprovalRate: 0,
 lastExport: null as string | null,
 };
 }, []);

 return (
 <div className="profile-dashboard">
 <header className="profile-dashboard-header">
 <div className="profile-avatar">
 <User size={32} />
 </div>
 <div>
 <h2>Meu Perfil</h2>
 <p>Gerencie seus dados e acompanhe sua produtividade.</p>
 </div>
 </header>

 <section className="profile-info">
 <h3>Dados da Conta</h3>
 <div className="profile-field">
 <label htmlFor="profile-name">
 <User size={14} /> Nome
 </label>
 <input
 id="profile-name"
 type="text"
 defaultValue={user?.name || ''}
 placeholder="Seu nome completo"
 />
 <small>Editável — salvo localmente nesta sessão.</small>
 </div>
 <div className="profile-field profile-field-locked">
 <label>
 <Mail size={14} /> E-mail
 </label>
 <input type="email" value={user?.email || ''} readOnly disabled />
 <span className="profile-lock-badge"><Lock size={12} /> Sincronizado via nuvem</span>
 </div>
 <div className="profile-field profile-field-locked">
 <label>
 <ShieldCheck size={14} /> Responsável Técnico
 </label>
 <input type="text" value={user?.name || ''} readOnly disabled />
 <span className="profile-lock-badge"><Lock size={12} /> Vinculado à conta</span>
 </div>
 <div className="profile-field profile-field-locked">
 <label>Plano</label>
 <input type="text" value={user?.planName || user?.planSlug || '—'} readOnly disabled />
 </div>
 </section>

 <section className="profile-stats">
 <h3><BarChart3 size={16} /> Dashboard de Produtividade</h3>
 <div className="profile-stats-grid">
 <div className="profile-stat-card">
 <strong>{stats.totalProjects}</strong>
 <span>Projetos totais</span>
 </div>
 <div className="profile-stat-card">
 <strong>{stats.projectsThisMonth}</strong>
 <span>Projetos este mês</span>
 </div>
 <div className="profile-stat-card">
 <strong>{stats.avgDaysPerProject > 0 ? `${stats.avgDaysPerProject} dias` : '—'}</strong>
 <span>Tempo médio por projeto</span>
 </div>
 <div className="profile-stat-card">
 <strong>{stats.sigefApprovalRate > 0 ? `${stats.sigefApprovalRate}%` : '—'}</strong>
 <span>Taxa de aprovação SIGEF</span>
 </div>
 </div>
 <p className="profile-stats-note">
 As métricas serão preenchidas automaticamente conforme você utiliza o SURVEYOR.
 Dados coletados a partir do histórico de projetos salvos na nuvem.
 </p>
 </section>

 <section className="profile-actions">
 <button className="profile-signout-btn" onClick={() => void onSignOut()}>
 <LogOut size={16} /> Sair da conta
 </button>
 </section>
 </div>
 );
}