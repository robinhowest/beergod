import React, { useEffect, useState, useCallback } from 'react';
import {
  FiTrendingUp,
  FiDollarSign,
  FiUsers,
  FiShoppingBag,
  FiRefreshCw,
  FiDownload,
  FiAlertTriangle,
  FiPackage,
  FiBarChart2,
  FiCreditCard,
} from 'react-icons/fi';
import { API_URL } from '../../Api/config';

const PERIODS = [
  { key: 'today', label: 'Hoje' },
  { key: '7d', label: '7 Dias' },
  { key: '30d', label: '30 Dias' },
  { key: 'month', label: 'Este Mês' },
  { key: 'all', label: 'Todo Período' },
];

const formatBRL = (val) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val) || 0);

const formatDateShort = (iso) => {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return '-';
  }
};

export function AdminAnalyticsPanel() {
  const [period, setPeriod] = useState('30d');
  const [costRatio, setCostRatio] = useState('0.45');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_URL}/orders/analytics?period=${encodeURIComponent(period)}&defaultCostRatio=${encodeURIComponent(costRatio)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.msg || 'Erro ao carregar métricas financeiras');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err.message || 'Falha ao consultar dados financeiros.');
    } finally {
      setLoading(false);
    }
  }, [period, costRatio]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExportCsv = () => {
    if (!data?.recentOrdersWithCommission?.length) return;
    const dev1 = data.developers?.[0]?.name || 'Desenvolvedor 1';
    const dev2 = data.developers?.[1]?.name || 'Desenvolvedor 2';
    const headers = [
      'Pedido',
      'Data',
      'Cliente',
      'Status',
      'Pagamento',
      'Entrega',
      'Venda Produtos (R$)',
      'Frete (R$)',
      'Total Pedido (R$)',
      'Custo Estimado (R$)',
      `${dev1} 10% (R$)`,
      `${dev2} 10% (R$)`,
      'Total Comissoes 20% (R$)',
      'Lucro Liquido Loja (R$)',
    ];

    const rows = data.recentOrdersWithCommission.map((row) => [
      String(row._id).slice(-6).toUpperCase(),
      formatDateShort(row.createdAt),
      `"${String(row.customer || '').replace(/"/g, '""')}"`,
      row.status,
      row.payment,
      `"${String(row.freteTipo || '').replace(/"/g, '""')}"`,
      row.itemsSubtotal.toFixed(2),
      row.freteValor.toFixed(2),
      row.total.toFixed(2),
      row.costTotal.toFixed(2),
      row.dev1Commission.toFixed(2),
      row.dev2Commission.toFixed(2),
      row.totalDevCommission.toFixed(2),
      row.netProfit.toFixed(2),
    ]);

    const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `beergod-relatorio-financeiro-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = data?.summary || {};
  const developers = data?.developers || [];
  const dailySeries = data?.dailySeries || [];
  const topProducts = data?.topProducts || [];
  const stockHealth = data?.stockHealth || {};
  const recentOrders = data?.recentOrdersWithCommission || [];
  const paymentBreakdown = data?.paymentBreakdown || { pix: { count: 0, revenue: 0 }, card: { count: 0, revenue: 0 }, outros: { count: 0, revenue: 0 } };
  const originBreakdown = data?.originBreakdown || {
    local: { label: 'Estoque Local (Tobias Barreto/SE)', units: 0, revenue: 0 },
    campinas: { label: 'CD Campinas/SP', units: 0, revenue: 0 },
  };

  const maxDailyRevenue = Math.max(1, ...dailySeries.map((d) => d.revenue));
  const totalPayOrders =
    (paymentBreakdown.pix?.count || 0) +
    (paymentBreakdown.card?.count || 0) +
    (paymentBreakdown.outros?.count || 0);
  const pixPercent = totalPayOrders > 0 ? Math.round((paymentBreakdown.pix.count / totalPayOrders) * 100) : 0;
  const cardPercent = totalPayOrders > 0 ? Math.round((paymentBreakdown.card.count / totalPayOrders) * 100) : 0;

  return (
    <div className="analytics-wrapper">
      {/* Barra de Controle de Período e Ações */}
      <div className="analytics-toolbar">
        <div className="analytics-periods" role="group" aria-label="Filtrar período">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`analytics-period-btn ${period === p.key ? 'active' : ''}`}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="analytics-toolbar-actions">
          <label className="analytics-cost-select" title="Custo estimado para peças locais sem custo cadastrado">
            <span>Custo padrão local:</span>
            <select value={costRatio} onChange={(e) => setCostRatio(e.target.value)}>
              <option value="0.35">35%</option>
              <option value="0.40">40%</option>
              <option value="0.45">45%</option>
              <option value="0.50">50%</option>
              <option value="0.55">55%</option>
              <option value="0.60">60%</option>
            </select>
          </label>

          <button type="button" className="admin-btn-action" onClick={fetchAnalytics} disabled={loading}>
            <FiRefreshCw size={14} className={loading ? 'spin-icon' : ''} />
            <span>Atualizar</span>
          </button>

          <button
            type="button"
            className="admin-btn-action"
            onClick={handleExportCsv}
            disabled={!recentOrders.length}
          >
            <FiDownload size={14} />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="ruby-alert ruby-alert-error">
          <FiAlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Linha 1: KPIs Financeiros Principais */}
      <div className="analytics-kpi-grid">
        <div className="analytics-kpi-card">
          <div className="analytics-kpi-head">
            <span>Faturamento Bruto</span>
            <FiDollarSign size={16} color="var(--accent)" />
          </div>
          <strong className="analytics-kpi-main">{loading ? '...' : formatBRL(summary.grossRevenue)}</strong>
          <small className="analytics-kpi-sub">
            Produtos: {formatBRL(summary.productsRevenue)} · Frete: {formatBRL(summary.shippingRevenue)}
          </small>
        </div>

        <div className="analytics-kpi-card">
          <div className="analytics-kpi-head">
            <span>Lucro Bruto (Pré-Comissão)</span>
            <FiTrendingUp size={16} color="var(--emerald)" />
          </div>
          <strong className="analytics-kpi-main">{loading ? '...' : formatBRL(summary.grossProfit)}</strong>
          <small className="analytics-kpi-sub">
            Custo estimado/real: {formatBRL(summary.estimatedCost)}
          </small>
        </div>

        <div className="analytics-kpi-card analytics-kpi-commission">
          <div className="analytics-kpi-head">
            <span>Comissões Devs (2 × 10%)</span>
            <FiUsers size={16} color="var(--accent)" />
          </div>
          <strong className="analytics-kpi-main" style={{ color: 'var(--accent)' }}>
            {loading ? '...' : formatBRL(summary.totalDevCommission)}
          </strong>
          <small className="analytics-kpi-sub">
            10% por dev sobre {formatBRL(summary.productsRevenue)} em vendas
          </small>
        </div>

        <div className="analytics-kpi-card analytics-kpi-net">
          <div className="analytics-kpi-head">
            <span>Lucro Líquido da Loja</span>
            <FiBarChart2 size={16} color="var(--emerald)" />
          </div>
          <strong className="analytics-kpi-main" style={{ color: 'var(--emerald)' }}>
            {loading ? '...' : formatBRL(summary.netProfitAfterCommissions)}
          </strong>
          <small className="analytics-kpi-sub">
            Margem líquida: <strong>{summary.netMarginPercent ?? 0}%</strong> (após custo + comissões)
          </small>
        </div>
      </div>

      {/* Bloco de Repasse Individual de Comissões dos 2 Desenvolvedores */}
      <section className="analytics-section-card">
        <div className="analytics-section-head">
          <div>
            <h3>Repasse de Comissões · Desenvolvedores (10% cada)</h3>
            <p>
              Cada desenvolvedor recebe 10% sobre o valor líquido das vendas de produtos (excluindo frete e pedidos cancelados).
            </p>
          </div>
          <span className="analytics-pill-accent">Taxa Total: 20% ({summary.validOrders ?? 0} vendas)</span>
        </div>

        <div className="dev-commission-grid">
          {(developers.length > 0
            ? developers
            : [
                { name: 'Desenvolvedor 1', rate: 0.1, amount: 0 },
                { name: 'Desenvolvedor 2', rate: 0.1, amount: 0 },
              ]
          ).map((dev, idx) => (
            <div key={idx} className="dev-commission-card">
              <div className="dev-commission-meta">
                <span className="dev-badge">DEV {idx + 1}</span>
                <span className="dev-rate">{Math.round((dev.rate || 0.1) * 100)}% por venda</span>
              </div>
              <strong className="dev-name">{dev.name}</strong>
              <span className="dev-amount">{loading ? '...' : formatBRL(dev.amount)}</span>
            </div>
          ))}

          <div className="dev-commission-card dev-commission-total">
            <div className="dev-commission-meta">
              <span className="dev-badge dev-badge-total">TOTAL REPASSE</span>
              <span className="dev-rate">2 devs × 10%</span>
            </div>
            <strong className="dev-name">Soma das Comissões</strong>
            <span className="dev-amount">{loading ? '...' : formatBRL(summary.totalDevCommission)}</span>
          </div>
        </div>
      </section>

      {/* Linha 2: Gráfico de Evolução Diária + Resumo Operacional */}
      <div className="analytics-two-col">
        <section className="analytics-section-card">
          <div className="analytics-section-head">
            <div>
              <h3>Evolução de Faturamento & Lucro Líquido</h3>
              <p>Comparativo diário de vendas de produtos (laranja) e lucro líquido (verde).</p>
            </div>
            <div className="chart-legend">
              <span><i className="legend-dot dot-rev" /> Vendas</span>
              <span><i className="legend-dot dot-net" /> Lucro Líq.</span>
            </div>
          </div>

          {dailySeries.length === 0 ? (
            <div className="analytics-empty-chart">
              Nenhuma venda registrada neste período.
            </div>
          ) : (
            <div className="analytics-bar-chart" role="img" aria-label="Gráfico de evolução diária">
              {dailySeries.slice(-14).map((day) => {
                const revH = Math.max(4, Math.round((day.revenue / maxDailyRevenue) * 100));
                const netH = Math.max(
                  2,
                  Math.round((Math.max(0, day.netProfit) / maxDailyRevenue) * 100)
                );
                return (
                  <div
                    key={day.date}
                    className="chart-col"
                    title={`${day.label} | ${day.orders} pedido(s) | Vendas: ${formatBRL(day.revenue)} | Lucro Líq.: ${formatBRL(day.netProfit)} | Comissões: ${formatBRL(day.devCommission)}`}
                  >
                    <div className="chart-bars-pair">
                      <div className="chart-bar bar-rev" style={{ height: `${revH}%` }} />
                      <div className="chart-bar bar-net" style={{ height: `${netH}%` }} />
                    </div>
                    <span className="chart-date-label">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="analytics-section-card">
          <div className="analytics-section-head">
            <div>
              <h3>Indicadores Operacionais</h3>
              <p>Ticket médio, pagamentos e distribuição por origem.</p>
            </div>
          </div>

          <div className="ops-mini-grid">
            <div className="ops-mini-item">
              <span>Ticket Médio</span>
              <strong>{formatBRL(summary.averageTicket)}</strong>
            </div>
            <div className="ops-mini-item">
              <span>Peças Vendidas</span>
              <strong>{summary.totalItemsSold ?? 0} un.</strong>
            </div>
            <div className="ops-mini-item">
              <span>Pedidos Válidos</span>
              <strong>{summary.validOrders ?? 0}</strong>
            </div>
            <div className="ops-mini-item">
              <span>Cancelados</span>
              <strong style={{ color: summary.cancelledOrders ? '#fb7185' : 'var(--text-primary)' }}>
                {summary.cancelledOrders ?? 0}
              </strong>
            </div>
          </div>

          {/* Meios de Pagamento */}
          <div className="ops-breakdown-block">
            <div className="ops-block-title">
              <FiCreditCard size={14} />
              <span>Meios de Pagamento</span>
            </div>
            <div className="ops-progress-row">
              <span>Pix ({paymentBreakdown.pix?.count || 0})</span>
              <span>{pixPercent}% · {formatBRL(paymentBreakdown.pix?.revenue)}</span>
            </div>
            <div className="ops-bar-track">
              <div className="ops-bar-fill fill-emerald" style={{ width: `${pixPercent}%` }} />
            </div>

            <div className="ops-progress-row">
              <span>Cartão ({paymentBreakdown.card?.count || 0})</span>
              <span>{cardPercent}% · {formatBRL(paymentBreakdown.card?.revenue)}</span>
            </div>
            <div className="ops-bar-track">
              <div className="ops-bar-fill fill-accent" style={{ width: `${cardPercent}%` }} />
            </div>
          </div>

          {/* Origem das Vendas */}
          <div className="ops-breakdown-block">
            <div className="ops-block-title">
              <FiShoppingBag size={14} />
              <span>Vendas por Estoque</span>
            </div>
            <div className="ops-origin-row">
              <span>{originBreakdown.local?.label}</span>
              <strong>
                {originBreakdown.local?.units || 0} un. · {formatBRL(originBreakdown.local?.revenue)}
              </strong>
            </div>
            <div className="ops-origin-row">
              <span>{originBreakdown.campinas?.label}</span>
              <strong>
                {originBreakdown.campinas?.units || 0} un. · {formatBRL(originBreakdown.campinas?.revenue)}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* Linha 3: Top Produtos & Saúde do Estoque */}
      <div className="analytics-two-col">
        <section className="analytics-section-card">
          <div className="analytics-section-head">
            <div>
              <h3>Mais Vendidos no Período</h3>
              <p>Ranking por faturamento gerado na vitrine.</p>
            </div>
          </div>

          {topProducts.length === 0 ? (
            <p className="analytics-muted-text">Sem vendas registradas no período selecionado.</p>
          ) : (
            <div className="top-products-list">
              {topProducts.map((item, i) => (
                <div key={i} className="top-product-row">
                  <span className="top-rank">#{i + 1}</span>
                  {item.image && <img src={item.image} alt={item.name} className="top-thumb" />}
                  <div className="top-info">
                    <strong>{item.name}</strong>
                    <span>{item.origin} · {item.units} un. vendida(s)</span>
                  </div>
                  <strong className="top-rev">{formatBRL(item.revenue)}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="analytics-section-card">
          <div className="analytics-section-head">
            <div>
              <h3>Saúde do Catálogo & Reposição</h3>
              <p>Resumo instantâneo de disponibilidade no banco de dados.</p>
            </div>
            <FiPackage size={16} color="var(--text-secondary)" />
          </div>

          <div className="ops-mini-grid">
            <div className="ops-mini-item">
              <span>Produtos Ativos</span>
              <strong>{stockHealth.totalActiveProducts ?? 0}</strong>
            </div>
            <div className="ops-mini-item">
              <span>Total de Peças</span>
              <strong>{stockHealth.totalUnitsInStock ?? 0}</strong>
            </div>
            <div className="ops-mini-item">
              <span>Estoque Baixo (≤3)</span>
              <strong style={{ color: 'var(--accent)' }}>{stockHealth.lowStockCount ?? 0}</strong>
            </div>
            <div className="ops-mini-item">
              <span>Esgotados</span>
              <strong style={{ color: '#fb7185' }}>{stockHealth.outOfStockCount ?? 0}</strong>
            </div>
          </div>

          {stockHealth.lowStockItems?.length > 0 && (
            <div className="low-stock-list">
              <span className="low-stock-title">Itens para reposição prioritária</span>
              {stockHealth.lowStockItems.map((it) => (
                <div key={it._id} className="low-stock-row">
                  <span className="low-stock-name">{it.name}</span>
                  <span className={`low-stock-qty ${it.units === 0 ? 'zero' : ''}`}>
                    {it.units === 0 ? 'Esgotado' : `${it.units} un.`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Linha 4: Extrato Detalhado de Pedidos & Comissões */}
      <section className="analytics-section-card">
        <div className="analytics-section-head">
          <div>
            <h3>Extrato de Vendas & Comissões por Pedido</h3>
            <p>Conferência transparente de faturamento, custo, repasse dos 2 devs e lucro líquido.</p>
          </div>
        </div>

        {recentOrders.length === 0 ? (
          <p className="analytics-muted-text">Nenhum pedido válido no período selecionado.</p>
        ) : (
          <div className="ruby-preview-table-wrap">
            <table className="ruby-preview-table">
              <thead>
                <tr>
                  <th>Pedido / Data</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  <th>Venda Produtos</th>
                  <th>Custo</th>
                  <th>Dev 1 (10%)</th>
                  <th>Dev 2 (10%)</th>
                  <th>Lucro Líq.</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((ord) => (
                  <tr key={ord._id}>
                    <td className="tabular-nums">
                      <strong>#{String(ord._id).slice(-6).toUpperCase()}</strong>
                      <div className="analytics-cell-sub">{formatDateShort(ord.createdAt)}</div>
                    </td>
                    <td>
                      <div>{ord.customer}</div>
                      <div className="analytics-cell-sub">{ord.freteTipo}</div>
                    </td>
                    <td>
                      <span className="origin-pill origin-meta">{ord.status}</span>
                    </td>
                    <td className="tabular-nums">{formatBRL(ord.itemsSubtotal)}</td>
                    <td className="tabular-nums">{formatBRL(ord.costTotal)}</td>
                    <td className="tabular-nums" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                      {formatBRL(ord.dev1Commission)}
                    </td>
                    <td className="tabular-nums" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                      {formatBRL(ord.dev2Commission)}
                    </td>
                    <td className="tabular-nums ruby-retail-highlight">
                      {formatBRL(ord.netProfit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
