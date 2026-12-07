import React, { useEffect, useState } from 'react';
import {
  FiRefreshCw,
  FiEye,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiDatabase,
  FiLayers,
  FiClock,
  FiShield,
} from 'react-icons/fi';
import { API_URL } from '../../Api/config';

const SHIRT_TYPES = [
  { key: 'TORCEDOR', label: 'Torcedor' },
  { key: 'JOGADOR', label: 'Jogador' },
  { key: 'RETRO', label: 'Retrô' },
  { key: 'FEMININA', label: 'Feminina' },
  { key: 'INFANTIL', label: 'Infantil' },
];

const formatBRL = (value) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);

const formatDateTime = (iso) => {
  if (!iso) return 'Nunca sincronizado';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return 'Recente';
  }
};

export function RubySyncPanel({ onSyncComplete }) {
  const [status, setStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [markupType, setMarkupType] = useState('fixed');
  const [markupValue, setMarkupValue] = useState('80');
  const [roundTo90, setRoundTo90] = useState(true);
  const [preserveCustomPrices, setPreserveCustomPrices] = useState(true);
  const [includeGrades, setIncludeGrades] = useState(false);
  const [selectedTypes, setSelectedTypes] = useState(SHIRT_TYPES.map((t) => t.key));

  const [previewData, setPreviewData] = useState(null);
  const [syncReport, setSyncReport] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyAction, setBusyAction] = useState(null); // 'preview' | 'sync' | 'clear' | null

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  };

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch(`${API_URL}/products/sync/ruby/status`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) throw new Error('Falha ao consultar status do espelhamento');
      const data = await res.json();
      setStatus(data);
      if (data.defaultMarkupType) setMarkupType(data.defaultMarkupType);
      if (data.defaultMarkupValue !== undefined) setMarkupValue(String(data.defaultMarkupValue));
    } catch (err) {
      setErrorMsg(err.message || 'Não foi possível carregar o status.');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const toggleType = (key) => {
    setSelectedTypes((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const buildPayload = () => ({
    markupType,
    markupValue: Number(markupValue) || 0,
    roundTo90,
    preserveCustomPrices,
    includeGrades,
    types: selectedTypes,
  });

  const handlePreview = async () => {
    if (selectedTypes.length === 0) {
      setErrorMsg('Selecione pelo menos um tipo de camisa para pré-visualizar.');
      return;
    }
    setBusyAction('preview');
    setErrorMsg('');
    setSyncReport(null);
    try {
      const res = await fetch(`${API_URL}/products/sync/ruby/preview`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Erro ao consultar catálogo do CD Campinas');
      setPreviewData(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncNow = async () => {
    if (selectedTypes.length === 0) {
      setErrorMsg('Selecione pelo menos um tipo de camisa para sincronizar.');
      return;
    }
    setBusyAction('sync');
    setErrorMsg('');
    try {
      const res = await fetch(`${API_URL}/products/sync/ruby`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Erro ao sincronizar estoque');
      setSyncReport(data.report);
      await fetchStatus();
      if (onSyncComplete) onSyncComplete();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearMirror = async () => {
    const confirmed = window.confirm(
      'Remover todos os produtos espelhados do CD Campinas/SP?\n\nOs produtos locais do BeerGod NÃO serão afetados.'
    );
    if (!confirmed) return;

    setBusyAction('clear');
    setErrorMsg('');
    setSyncReport(null);
    try {
      const res = await fetch(`${API_URL}/products/sync/ruby`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Erro ao limpar produtos espelhados');
      setPreviewData(null);
      await fetchStatus();
      if (onSyncComplete) onSyncComplete();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="admin-panel-card ruby-sync-panel">
      <div className="panel-card-header">
        <div>
          <h2>Sincronização de Estoque · CD Campinas/SP</h2>
          <p className="ruby-sync-subtitle">
            Espelha automaticamente o estoque do Centro de Distribuição em Campinas/SP (CEP 13054-971) para a vitrine da BeerGod, sem alterar o estoque local de Tobias Barreto/SE.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="ruby-kpi-grid">
        <div className="ruby-kpi-card">
          <div className="ruby-kpi-icon">
            <FiShield size={16} color="var(--emerald)" />
          </div>
          <div>
            <span className="ruby-kpi-label">Estoque Local (Intacto)</span>
            <strong className="ruby-kpi-value">
              {loadingStatus ? '...' : status?.totalLocal ?? 0}
            </strong>
          </div>
        </div>

        <div className="ruby-kpi-card">
          <div className="ruby-kpi-icon">
            <FiDatabase size={16} color="var(--accent)" />
          </div>
          <div>
            <span className="ruby-kpi-label">Espelhados CD Campinas</span>
            <strong className="ruby-kpi-value">
              {loadingStatus ? '...' : status?.totalRuby ?? 0}
            </strong>
          </div>
        </div>

        <div className="ruby-kpi-card">
          <div className="ruby-kpi-icon">
            <FiLayers size={16} color="var(--emerald)" />
          </div>
          <div>
            <span className="ruby-kpi-label">Ativos na Vitrine</span>
            <strong className="ruby-kpi-value">
              {loadingStatus ? '...' : status?.activeRuby ?? 0}
            </strong>
          </div>
        </div>

        <div className="ruby-kpi-card">
          <div className="ruby-kpi-icon">
            <FiClock size={16} color="var(--text-secondary)" />
          </div>
          <div>
            <span className="ruby-kpi-label">Última Sincronização</span>
            <strong className="ruby-kpi-value ruby-kpi-date">
              {loadingStatus ? '...' : formatDateTime(status?.lastSyncedAt)}
            </strong>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="ruby-alert ruby-alert-error">
          <FiAlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {syncReport && (
        <div className="ruby-alert ruby-alert-success">
          <FiCheckCircle size={16} />
          <span>
            Sincronização concluída em {(syncReport.durationMs / 1000).toFixed(1)}s:{' '}
            <strong>+{syncReport.created} novos</strong>,{' '}
            <strong>{syncReport.updated} atualizados</strong>,{' '}
            <strong>{syncReport.deactivated} pausados (sem estoque)</strong>.
          </span>
        </div>
      )}

      {/* Regras de Precificação e Filtros */}
      <div className="ruby-config-grid">
        <div className="form-group">
          <label>Regra de Margem (Varejo BeerGod)</label>
          <select value={markupType} onChange={(e) => setMarkupType(e.target.value)}>
            <option value="fixed">Valor Fixo sobre custo base (+ R$)</option>
            <option value="percent">Percentual sobre custo base (+ %)</option>
          </select>
        </div>

        <div className="form-group">
          <label>{markupType === 'percent' ? 'Margem (%)' : 'Acréscimo Fixo (R$)'}</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={markupValue}
            onChange={(e) => setMarkupValue(e.target.value)}
          />
        </div>
      </div>

      {/* Tipos de Camisa */}
      <div className="ruby-types-section">
        <label className="section-subtitle">Versões para espelhar do CD Campinas</label>
        <div className="category-chips-row">
          {SHIRT_TYPES.map((type) => {
            const active = selectedTypes.includes(type.key);
            return (
              <label key={type.key} className={`category-chip ${active ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleType(type.key)}
                />
                <span>{type.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Opções Avançadas */}
      <div className="flags-grid ruby-options-grid">
        <label className={`flag-card ${roundTo90 ? 'active' : ''}`}>
          <input
            type="checkbox"
            checked={roundTo90}
            onChange={(e) => setRoundTo90(e.target.checked)}
          />
          <div className="flag-content">
            <strong>Arredondar para ,90</strong>
            <span>Ex: R$ 144,00 vira R$ 144,90</span>
          </div>
        </label>

        <label className={`flag-card ${preserveCustomPrices ? 'active' : ''}`}>
          <input
            type="checkbox"
            checked={preserveCustomPrices}
            onChange={(e) => setPreserveCustomPrices(e.target.checked)}
          />
          <div className="flag-content">
            <strong>Preservar Preços Editados</strong>
            <span>Atualiza apenas estoque em itens já sincronizados</span>
          </div>
        </label>

        <label className={`flag-card ${includeGrades ? 'active' : ''}`}>
          <input
            type="checkbox"
            checked={includeGrades}
            onChange={(e) => setIncludeGrades(e.target.checked)}
          />
          <div className="flag-content">
            <strong>Incluir Grades (12 pçs)</strong>
            <span>Por padrão oculta fardos fechados de atacado</span>
          </div>
        </label>
      </div>

      {/* Ações */}
      <div className="ruby-actions-row">
        <button
          type="button"
          className="admin-btn-secondary"
          onClick={handlePreview}
          disabled={busyAction !== null}
        >
          <FiEye size={15} />
          <span>{busyAction === 'preview' ? 'Consultando CD Campinas...' : 'Pré-visualizar Catálogo'}</span>
        </button>

        <button
          type="button"
          className="admin-btn-primary"
          onClick={handleSyncNow}
          disabled={busyAction !== null}
        >
          <FiRefreshCw size={15} className={busyAction === 'sync' ? 'spin-icon' : ''} />
          <span>{busyAction === 'sync' ? 'Sincronizando Estoque...' : 'Sincronizar Estoque Agora'}</span>
        </button>

        {status?.totalRuby > 0 && (
          <button
            type="button"
            className="admin-btn-action danger"
            onClick={handleClearMirror}
            disabled={busyAction !== null}
          >
            <FiTrash2 size={14} />
            <span>{busyAction === 'clear' ? 'Removendo...' : 'Limpar Espelho CD'}</span>
          </button>
        )}
      </div>

      {/* Prévia sem gravar no banco */}
      {previewData && (
        <div className="ruby-preview-box">
          <div className="ruby-preview-header">
            <h3>
              Pré-visualização ao Vivo ({previewData.eligibleCount} produtos elegíveis ·{' '}
              {previewData.inStockCount} com estoque)
            </h3>
            <span className="ruby-preview-note">
              Nenhum dado foi gravado no banco ainda.
            </span>
          </div>

          <div className="ruby-preview-table-wrap">
            <table className="ruby-preview-table">
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Versão / Liga</th>
                  <th>Custo Base</th>
                  <th>Venda BeerGod</th>
                  <th>Tamanhos em Estoque</th>
                </tr>
              </thead>
              <tbody>
                {previewData.samples.map((item) => (
                  <tr key={item.externalId}>
                    <td>
                      <div className="ruby-preview-product-cell">
                        {item.image && <img src={item.image} alt={item.name} />}
                        <span>{item.name}</span>
                      </div>
                    </td>
                    <td>
                      <span className="ruby-type-tag">{item.shirtType}</span>
                      {item.league && <small className="ruby-league-text">{item.league}</small>}
                    </td>
                    <td className="tabular-nums">{formatBRL(item.costPrice)}</td>
                    <td className="tabular-nums ruby-retail-highlight">{formatBRL(item.retailPrice)}</td>
                    <td>
                      <div className="stock-size-pills">
                        {item.sizes.length > 0 ? (
                          item.sizes.map((s) => (
                            <span key={s} className="stock-size-pill">
                              {s}
                            </span>
                          ))
                        ) : (
                          <span className="ruby-empty-stock">Esgotado</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
