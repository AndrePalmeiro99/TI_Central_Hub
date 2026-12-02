import React, { useEffect, useState } from 'react';
import {
  Search,
  Download,
  RefreshCw,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
  Phone,
  Database,
} from 'lucide-react';
import {
  checkConversasHealth,
  buscarConversas,
  baixarConversasCsv,
} from '../services/conversasApi';

function paraSql(valor) {
  if (!valor) return '';
  const v = valor.replace('T', ' ');
  return v.length === 16 ? `${v}:00` : v;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightText({ text, term }) {
  const safeText = text ?? '';
  const cleanTerm = (term || '').trim();
  if (!cleanTerm) return <>{safeText}</>;

  const regex = new RegExp(`(${escapeRegExp(cleanTerm)})`, 'gi');
  const parts = safeText.split(regex);
  const lowerTerm = cleanTerm.toLowerCase();

  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === lowerTerm ? (
          <mark
            key={idx}
            style={{
              background: 'rgba(245, 158, 11, 0.35)',
              color: 'inherit',
              padding: '0 3px',
              borderRadius: '4px',
            }}
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export default function ConversasPanel({ session }) {
  const token = session?.access_token;

  const [health, setHealth] = useState({ loading: true, ok: false, bancoDisponivel: false, erro: null });
  const [filtro, setFiltro] = useState('');
  const [palavra, setPalavra] = useState('');
  const [usarPeriodo, setUsarPeriodo] = useState(false);
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  const [loading, setLoading] = useState(false);
  const [exportingMode, setExportingMode] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusError, setStatusError] = useState(false);

  const [dados, setDados] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [termoDestaque, setTermoDestaque] = useState('');

  const verificarSaude = async () => {
    setHealth((prev) => ({ ...prev, loading: true }));
    try {
      const res = await checkConversasHealth(token);
      setHealth({
        loading: false,
        ok: res.ok,
        bancoDisponivel: res.bancoDisponivel,
        erro: res.erro,
      });
    } catch {
      setHealth({
        loading: false,
        ok: false,
        bancoDisponivel: false,
        erro: 'API de conversas indisponível.',
      });
    }
  };

  useEffect(() => {
    verificarSaude();
  }, [token]);

  const getFiltrosPayload = () => ({
    filtro: filtro.trim(),
    palavra: palavra.trim(),
    inicio: usarPeriodo ? paraSql(inicio) : '',
    fim: usarPeriodo ? paraSql(fim) : '',
  });

  const handleBuscar = async (e) => {
    e.preventDefault();
    if (!filtro.trim() && !palavra.trim()) {
      setStatusMsg('Informe o nome do contato ou uma palavra-chave.');
      setStatusError(true);
      return;
    }

    setLoading(true);
    setStatusError(false);
    setStatusMsg('Consultando banco SQLite...');

    try {
      const payload = getFiltrosPayload();
      const resp = await buscarConversas(payload, token);
      setDados(resp);
      setSelectedIndex(0);
      setTermoDestaque(palavra.trim());

      const totalConv = resp.conversas?.length || 0;
      if (totalConv > 0) {
        setStatusMsg(
          `${totalConv} conversa(s) · ${resp.totalMensagens} mensagem(ns)` +
            (resp.limiteAtingido ? ' · limite atingido, refine o filtro' : '')
        );
      } else {
        setStatusMsg(
          usarPeriodo
            ? 'Nenhuma mensagem encontrada no período.'
            : 'Nenhuma mensagem encontrada para este contato.'
        );
      }
    } catch (err) {
      setStatusMsg(err.message || 'Erro ao consultar conversas.');
      setStatusError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleExportar = async (modo) => {
    setExportingMode(modo);
    setStatusError(false);
    try {
      await baixarConversasCsv({ modo, ...getFiltrosPayload() }, token);
    } catch (err) {
      setStatusMsg(err.message || 'Erro ao exportar CSV.');
      setStatusError(true);
    } finally {
      setExportingMode(null);
    }
  };

  const conversas = dados?.conversas || [];
  const conversaAtiva = conversas[selectedIndex] || null;
  const valorEntrada = dados?.valorEntrada || 'Empresa → Contato';

  const badgeStyle = health.loading
    ? { bg: 'rgba(59, 130, 246, 0.12)', border: 'rgba(59, 130, 246, 0.3)', color: 'var(--accent-blue)', label: 'Verificando API...' }
    : health.ok && health.bancoDisponivel
      ? { bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)', color: 'var(--accent-green)', label: 'API Online · Banco SQLite conectado' }
      : health.ok
        ? { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.35)', color: 'var(--accent-orange)', label: 'API Online · Banco SQLite não encontrado' }
        : { bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.35)', color: 'var(--accent-red)', label: health.erro || 'API Offline' };

  const inputStyle = {
    width: '100%',
    padding: '0.6rem 0.85rem',
    borderRadius: '10px',
    border: '1px solid var(--border-input, var(--border-light))',
    background: 'var(--bg-input, rgba(255,255,255,0.04))',
    color: 'var(--text-main)',
    fontSize: '0.88rem',
    outline: 'none',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Cabeçalho e Filtros */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '1.25rem',
          }}
        >
          <div>
            <h2 className="font-outfit" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.35rem' }}>
              <Database size={20} color="var(--accent-blue)" />
              Análise de Conversas (SQLite)
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Consulta de histórico e exportação CSV via API integrada.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.4rem 0.85rem',
                borderRadius: '999px',
                fontSize: '0.75rem',
                fontWeight: '700',
                background: badgeStyle.bg,
                border: `1px solid ${badgeStyle.border}`,
                color: badgeStyle.color,
              }}
            >
              {health.ok && health.bancoDisponivel ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
              {badgeStyle.label}
            </span>

            <button
              type="button"
              onClick={verificarSaude}
              disabled={health.loading}
              title="Verificar conexão com a API de conversas"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.45rem',
                borderRadius: '10px',
                border: '1px solid var(--border-light)',
                background: 'var(--bg-card)',
                color: 'var(--text-main)',
                cursor: health.loading ? 'not-allowed' : 'pointer',
              }}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <form onSubmit={handleBuscar} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.85rem',
              alignItems: 'end',
            }}
          >
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Contato
              <input
                type="text"
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                placeholder="Digite o nome do contato"
                style={inputStyle}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Palavra-chave
              <input
                type="search"
                value={palavra}
                onChange={(e) => setPalavra(e.target.value)}
                placeholder="Termo em alguma mensagem"
                style={inputStyle}
              />
            </label>

            {usarPeriodo && (
              <>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Início
                  <input
                    type="datetime-local"
                    step="1"
                    required={usarPeriodo}
                    value={inicio}
                    onChange={(e) => setInicio(e.target.value)}
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Fim
                  <input
                    type="datetime-local"
                    step="1"
                    required={usarPeriodo}
                    value={fim}
                    onChange={(e) => setFim(e.target.value)}
                    style={inputStyle}
                  />
                </label>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.85rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-main)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={usarPeriodo}
                onChange={(e) => setUsarPeriodo(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: 'var(--accent-blue)' }}
              />
              Informar período
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              <button
                type="submit"
                disabled={loading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1.1rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(59, 130, 246, 0.45)',
                  background: 'var(--accent-blue)',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: loading ? 'wait' : 'pointer',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                <Search size={15} />
                {loading ? 'Buscando...' : 'Buscar'}
              </button>

              <button
                type="button"
                disabled={conversas.length === 0 || Boolean(exportingMode)}
                onClick={() => handleExportar('resumo')}
                className="btn-excel"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: 'var(--accent-green)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: conversas.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: conversas.length === 0 ? 0.45 : 1,
                }}
              >
                <Download size={14} />
                {exportingMode === 'resumo' ? 'Exportando...' : 'CSV resumo'}
              </button>

              <button
                type="button"
                disabled={conversas.length === 0 || Boolean(exportingMode)}
                onClick={() => handleExportar('detalhado')}
                className="btn-excel"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 0.95rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: 'var(--accent-green)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: conversas.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: conversas.length === 0 ? 0.45 : 1,
                }}
              >
                <Download size={14} />
                {exportingMode === 'detalhado' ? 'Exportando...' : 'CSV detalhado'}
              </button>
            </div>
          </div>
        </form>

        {statusMsg && (
          <p
            style={{
              marginTop: '0.85rem',
              fontSize: '0.83rem',
              fontWeight: 600,
              color: statusError ? 'var(--accent-red)' : 'var(--text-muted)',
            }}
          >
            {statusMsg}
          </p>
        )}
      </div>

      {/* Lista + Painel de Chat */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)',
          gap: '1.25rem',
          minHeight: '520px',
        }}
      >
        {/* Lista de Conversas */}
        <aside
          className="glass-panel scroll-list"
          style={{
            padding: '0.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            maxHeight: '640px',
            overflowY: 'auto',
          }}
        >
          {conversas.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              <MessageSquare size={26} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
              <p>Nenhuma conversa carregada.</p>
            </div>
          ) : (
            conversas.map((c, idx) => {
              const ativo = idx === selectedIndex;
              return (
                <button
                  key={c.conversa_id ?? idx}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  style={{
                    textAlign: 'left',
                    padding: '0.8rem 0.9rem',
                    borderRadius: '12px',
                    border: ativo ? '1px solid rgba(59, 130, 246, 0.55)' : '1px solid var(--border-light)',
                    background: ativo ? 'rgba(59, 130, 246, 0.14)' : 'rgba(255, 255, 255, 0.02)',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.3rem',
                    transition: 'var(--transition)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.contato_nome || 'Contato sem nome'}
                    </strong>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'rgba(59, 130, 246, 0.18)',
                        color: 'var(--accent-blue)',
                        flexShrink: 0,
                      }}
                    >
                      {c.total_mensagens}
                    </span>
                  </div>

                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Phone size={11} />
                    {c.contato_telefone || 'Sem telefone'}
                  </span>

                  <small style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={11} />
                    {c.primeira_mensagem} → {String(c.ultima_mensagem || '').slice(11)}
                  </small>
                </button>
              );
            })
          )}
        </aside>

        {/* Painel de Mensagens */}
        <section
          className="glass-panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '640px',
            overflow: 'hidden',
          }}
        >
          {!conversaAtiva ? (
            <div style={{ margin: 'auto', padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <MessageSquare size={34} style={{ opacity: 0.35, marginBottom: '0.6rem' }} />
              <p style={{ fontSize: '0.95rem' }}>Busque um contato ou palavra-chave para visualizar as conversas.</p>
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderBottom: '1px solid var(--border-light)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <div>
                  <h3 className="font-outfit" style={{ fontSize: '1.05rem' }}>
                    {conversaAtiva.contato_nome || 'Contato sem nome'}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {conversaAtiva.contato_telefone || 'Sem telefone'} · ID {String(conversaAtiva.conversa_id)}
                  </span>
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  {conversaAtiva.total_mensagens} mensagem(ns)
                </span>
              </div>

              <div
                className="scroll-list"
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '1.1rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.7rem',
                }}
              >
                {conversaAtiva.mensagens.map((m, idx) => {
                  const recebida = m.direcao === valorEntrada;
                  return (
                    <div
                      key={idx}
                      style={{
                        alignSelf: recebida ? 'flex-start' : 'flex-end',
                        maxWidth: '78%',
                        padding: '0.65rem 0.9rem',
                        borderRadius: '14px',
                        border: recebida
                          ? '1px solid var(--border-light)'
                          : '1px solid rgba(59, 130, 246, 0.35)',
                        background: recebida
                          ? 'rgba(255, 255, 255, 0.04)'
                          : 'rgba(59, 130, 246, 0.16)',
                        color: 'var(--text-main)',
                      }}
                    >
                      {m.tipo && m.tipo !== 'TEXT' && (
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            padding: '1px 6px',
                            borderRadius: '6px',
                            marginBottom: '0.3rem',
                            background: 'rgba(139, 92, 246, 0.2)',
                            color: 'var(--accent-purple)',
                          }}
                        >
                          {m.tipo}
                        </span>
                      )}
                      <p style={{ fontSize: '0.86rem', lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        <HighlightText text={m.texto ?? ''} term={termoDestaque} />
                      </p>
                      <div style={{ marginTop: '0.3rem', fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'right' }}>
                        {m.criado_em}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

