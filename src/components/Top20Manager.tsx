import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  calculateTop20Analytics,
  Top20SortOption,
  TeamSalesMeasures,
  QuarterlyForecastResult,
  formatBRL,
  formatCompactBRL,
  formatPercent,
} from '../utils/biMeasures';

interface Top20ManagerProps {
  gestaoTop20: any;
  onRestoreBase: () => void;
  teamMeasures?: TeamSalesMeasures;
  quarterlyForecast?: QuarterlyForecastResult;
  selectedYear?: string;
}

export const Top20Manager: React.FC<Top20ManagerProps> = ({
  gestaoTop20,
  onRestoreBase,
  teamMeasures,
  quarterlyForecast,
  selectedYear = '2026',
}) => {
  const [sortBy, setSortBy] = useState<Top20SortOption>('ranking');
  const [filterCluster, setFilterCluster] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [confirmRestore, setConfirmRestore] = useState<boolean>(false);
  const [chartMode, setChartMode] = useState<'stacked' | 'grouped'>('stacked');
  const [projectionMethod, setProjectionMethod] = useState<'sazonal' | 'runRate'>('sazonal');
  const [selectedYears, setSelectedYears] = useState<Record<string, boolean>>({
    '2022': true,
    '2023': true,
    '2024': true,
    '2025': true,
    '2026': true,
    '2027': true,
    '2028': true,
  });

  const summary = useMemo(() => {
    return calculateTop20Analytics(gestaoTop20, sortBy, filterCluster, searchTerm);
  }, [gestaoTop20, sortBy, filterCluster, searchTerm]);

  const filteredClients = summary.clients;

  const chartData = useMemo(() => {
    return filteredClients.map((c) => ({
      id: c.id,
      fullName: c.nome,
      shortName: c.nome.split(' ').slice(0, 2).join(' '),
      cluster: c.cluster,
      relevancia: c.relevancia,
      '2022': c.val2022,
      '2023': c.val2023,
      '2024': c.val2024,
      '2025': c.val2025,
      '2026': c.projection2026,
      '2027': c.projection2027,
      '2028': c.projection2028,
      yoy25vs24: c.yoy25vs24,
      share2025: c.shareTotal2025,
      share2026: c.shareTotal2026,
    }));
  }, [filteredClients]);

  const toggleYear = (yr: string) => {
    setSelectedYears((prev) => ({ ...prev, [yr]: !prev[yr] }));
  };

  // Paleta fiel ao layout executivo de referência (2022-2028)
  const yearColors: Record<string, string> = {
    '2022': '#f97316',
    '2023': '#ef4444',
    '2024': '#64748b',
    '2025': '#eab308',
    '2026': '#10b981',
    '2027': '#3b82f6',
    '2028': '#8b5cf6',
  };

  const yearLabels: Record<string, string> = {
    '2022': '2022',
    '2023': '2023',
    '2024': '2024',
    '2025': '2025',
    '2026': '2026 Proj',
    '2027': '2027 Proj',
    '2028': '2028 Proj',
  };

  const CustomChartTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const client = payload[0]?.payload;
      const totalDisplayed = payload.reduce((acc: number, e: any) => acc + (Number(e.value) || 0), 0);
      return (
        <div className="bg-[#0b0f17] border border-slate-700 p-4 rounded-xl shadow-2xl text-xs max-w-sm">
          <div className="border-b border-slate-800 pb-2 mb-2">
            <p className="text-white font-bold text-sm">{client?.fullName}</p>
            <p className="text-slate-400 text-[11px] mt-0.5">
              {client?.cluster} · <span className="text-amber-400 font-semibold">{client?.relevancia}</span>
            </p>
          </div>
          <div className="space-y-1 font-mono tabular-nums">
            {payload.map((entry: any, i: number) => (
              <div key={i} className="flex justify-between items-center gap-6">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: entry.color }} />
                  {yearLabels[entry.dataKey] || entry.name}
                </span>
                <span className="text-white font-semibold">{formatBRL(entry.value)}</span>
              </div>
            ))}
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-800 flex justify-between items-center text-[11px] font-mono tabular-nums">
            <span className="text-slate-400">Volume Exibido</span>
            <span className="text-emerald-400 font-bold">{formatBRL(totalDisplayed)}</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400 flex justify-between font-mono tabular-nums">
            <span>
              YoY 25/24:{' '}
              <strong className={client?.yoy25vs24 >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {formatPercent(client?.yoy25vs24, 1)}
              </strong>
            </span>
            <span>
              Share 2026: <strong className="text-emerald-400">{formatPercent(client?.share2026, 1)}</strong>
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  const handleConfirmRestore = () => {
    onRestoreBase();
    setConfirmRestore(false);
  };

  const totals = summary.filteredTotals;
  const filteredShare2026 = filteredClients.reduce((acc, c) => acc + c.shareTotal2026, 0);

  // Executive KPI & Quarterly curve derivations
  const isSazonal = projectionMethod === 'sazonal';
  const syllas = teamMeasures?.syllasConsolidated;
  const v1 = teamMeasures?.sellers.find((s) => s.id === 'V1');
  const v2 = teamMeasures?.sellers.find((s) => s.id === 'V2');

  const activePrevisao = quarterlyForecast
    ? isSazonal
      ? quarterlyForecast.previsaoFechamentoSazonal
      : quarterlyForecast.previsaoFechamentoRunRate
    : 0;
  const activeGap = quarterlyForecast
    ? isSazonal
      ? quarterlyForecast.gapPrevisaoMeta
      : quarterlyForecast.gapRunRateMeta
    : 0;
  const activeSaldo = quarterlyForecast
    ? isSazonal
      ? quarterlyForecast.saldoPrevisaoMeta
      : quarterlyForecast.saldoRunRateMeta
    : 0;
  const metaAnual = quarterlyForecast?.metaAnual || 2180000;
  const pctPrevisaoMeta = metaAnual > 0 ? (activePrevisao / metaAnual) * 100 : 0;
  const diffPctMeta = pctPrevisaoMeta - 100;

  const quarterlyCurveData = useMemo(() => {
    if (!quarterlyForecast) return [];
    let cumReal = 0;
    return quarterlyForecast.quarters.map((q) => {
      cumReal += q.realizado;
      const proj = isSazonal ? q.projetadoSazonal : q.projetadoRunRate;
      return {
        name: `${q.trimestre} Tri`,
        realizado: q.realizado,
        meta: q.meta,
        projetado: proj,
        acumuladoReal: cumReal,
      };
    });
  }, [quarterlyForecast, isSazonal]);

  const topTwoClients = useMemo(() => {
    const sorted = [...summary.clients].sort((a, b) => b.projection2026 - a.projection2026);
    return sorted.slice(0, 2);
  }, [summary.clients]);

  const lowSellerAlert = useMemo(() => {
    if (!teamMeasures) return null;
    const candidates = teamMeasures.sellers.filter((s) => !s.isSKG && s.metaAnual > 0 && s.atingimento < 50);
    if (candidates.length === 0) return null;
    return candidates.sort((a, b) => a.atingimento - b.atingimento)[0];
  }, [teamMeasures]);

  return (
    <div className="space-y-5">
      {/* 1. 4-Column Executive KPI Strip (Syllas Consolidado, V1, V2, Previsão) */}
      {teamMeasures && quarterlyForecast && syllas && (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* KPI 1: Syllas Consolidado */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Syllas (Dir.) · Consolidado (Syllas + SK-G)
              </p>
              <p className="text-2xl lg:text-[28px] font-bold text-white font-mono tabular-nums tracking-tight mt-2">
                {formatBRL(syllas.realizadoConsolidado)}
              </p>
              <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-mono tabular-nums">
                <span>
                  Meta: <strong className="text-slate-200">{formatBRL(syllas.metaConsolidada)}</strong>
                </span>
                <span className="text-emerald-400 font-semibold">
                  {formatPercent(syllas.atingimentoReal, 1)} real
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${Math.min(Math.max(syllas.atingimentoReal, 0), 100)}%` }}
                />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-mono tabular-nums">
              <span>
                Direto: <strong className="text-emerald-400">{formatBRL(syllas.realizadoSyllas)}</strong> (
                {formatPercent(syllas.shareSyllas, 1)})
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                SK-G: <strong className="text-indigo-400">{formatBRL(syllas.realizadoSKG)}</strong>
              </span>
            </div>
          </div>

          {/* KPI 2: Vendedora 01 */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {v1?.label || 'VENDEDORA 01'}
              </p>
              <p className="text-2xl lg:text-[28px] font-bold text-white font-mono tabular-nums tracking-tight mt-2">
                {formatBRL(v1?.realizadoTotal || 0)}
              </p>
              <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-mono tabular-nums">
                <span>
                  Meta: <strong className="text-slate-200">{formatBRL(v1?.metaAnual || 0)}</strong>
                </span>
                <span className="text-blue-400 font-semibold">{formatPercent(v1?.atingimento || 0, 1)}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-blue-500 transition-all duration-500"
                  style={{ width: `${Math.min(Math.max(v1?.atingimento || 0, 0), 100)}%` }}
                />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
              <span>Saldo / Gap</span>
              <span className="text-slate-300 font-semibold">
                {(v1?.gap || 0) <= 0
                  ? `+${formatBRL(Math.abs(v1?.gap || 0))}`
                  : `-${formatBRL(v1?.gap || 0)}`}
              </span>
            </div>
          </div>

          {/* KPI 3: Vendedora 02 */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {v2?.label || 'VENDEDORA 02'}
              </p>
              <p className="text-2xl lg:text-[28px] font-bold text-white font-mono tabular-nums tracking-tight mt-2">
                {formatBRL(v2?.realizadoTotal || 0)}
              </p>
              <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-mono tabular-nums">
                <span>
                  Meta: <strong className="text-slate-200">{formatBRL(v2?.metaAnual || 0)}</strong>
                </span>
                <span className="text-rose-400 font-semibold">{formatPercent(v2?.atingimento || 0, 1)}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-rose-500 transition-all duration-500"
                  style={{ width: `${Math.min(Math.max(v2?.atingimento || 0, 0), 100)}%` }}
                />
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
              <span>Status Carteira</span>
              <span className={(v2?.atingimento || 0) >= 70 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {v2?.statusLabel || 'Déficit'}
              </span>
            </div>
          </div>

          {/* KPI 4: Previsão de Fechamento */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Previsão de Fechamento {selectedYear} ({isSazonal ? 'Sazonal' : 'Run-Rate'})
              </p>
              <p className="text-2xl lg:text-[28px] font-bold text-white font-mono tabular-nums tracking-tight mt-2">
                {formatBRL(activePrevisao)}
              </p>
              <div className="mt-2 flex items-center gap-2 text-xs font-semibold font-mono tabular-nums">
                <span
                  className={
                    activeGap === 0
                      ? 'text-emerald-400'
                      : pctPrevisaoMeta >= 85
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }
                >
                  {activeGap === 0 ? '▲ SUPERÁVIT PREVISTO' : '▼ GAP PREVISTO'} (
                  {diffPctMeta >= 0 ? '+' : ''}
                  {diffPctMeta.toFixed(1)}%)
                </span>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
              <span>Meta: {formatCompactBRL(metaAnual)}</span>
              <span className={activeGap === 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {activeGap === 0
                  ? `Superado +${formatCompactBRL(activeSaldo)}`
                  : `Faltante -${formatCompactBRL(activeGap)}`}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 2. Centerpiece Chart: Gestão Top 20 — Performance Histórica & Projeção (2022–2028) */}
      <section className="bg-[#111722] border border-slate-800/90 rounded-xl p-6">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-5">
          <div>
            <h2 className="text-base lg:text-lg font-bold uppercase tracking-wide text-white">
              Gestão Top 20 — Performance Histórica &amp; Projeção (2022–2028)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Visualização completa das {filteredClients.length} contas da carteira comercial (base de {summary.totalBaseCount} clientes) · Total 2025:{' '}
              <span className="text-amber-400 font-mono tabular-nums font-semibold">{formatBRL(totals.total2025)}</span> · Proj 2026:{' '}
              <span className="text-emerald-400 font-mono tabular-nums font-semibold">{formatBRL(totals.totalProj2026)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Inline Legend + Year Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              {Object.keys(yearColors).map((yr) => (
                <button
                  key={yr}
                  onClick={() => toggleYear(yr)}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                    selectedYears[yr]
                      ? 'text-slate-200 bg-slate-800/70'
                      : 'text-slate-500 hover:text-slate-300 opacity-60'
                  }`}
                  title={`Alternar visibilidade do ano ${yr}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                    style={{ backgroundColor: yearColors[yr] }}
                  />
                  <span>{yearLabels[yr]}</span>
                </button>
              ))}
            </div>

            {/* Chart Stack/Group Mode */}
            <div className="flex items-center bg-[#0b0f17] p-0.5 rounded-lg border border-slate-800">
              <button
                onClick={() => setChartMode('stacked')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'stacked' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Empilhado
              </button>
              <button
                onClick={() => setChartMode('grouped')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'grouped' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Agrupado
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width Chart Container */}
        <div className={chartMode === 'grouped' ? 'overflow-x-auto pb-2 custom-scrollbar' : ''}>
          <div
            style={
              chartMode === 'grouped'
                ? { minWidth: `${Math.max(1100, chartData.length * 60)}px`, height: 390 }
                : { width: '100%', height: 390 }
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 12, left: 4, bottom: 72 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  stroke="#64748b"
                  interval={0}
                  angle={-38}
                  textAnchor="end"
                  fontSize={10}
                  tick={{ fill: '#94a3b8', fontWeight: 600 }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  tickFormatter={(v) => (v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : `${(v / 1000).toFixed(0)}k`)}
                  fontSize={11}
                  width={56}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.06)' }} />
                {selectedYears['2022'] && (
                  <Bar
                    dataKey="2022"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2022']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2023'] && (
                  <Bar
                    dataKey="2023"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2023']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2024'] && (
                  <Bar
                    dataKey="2024"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2024']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2025'] && (
                  <Bar
                    dataKey="2025"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2025']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2026'] && (
                  <Bar
                    dataKey="2026"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2026']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2027'] && (
                  <Bar
                    dataKey="2027"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2027']}
                    radius={chartMode === 'stacked' ? [0, 0, 0, 0] : [3, 3, 0, 0]}
                  />
                )}
                {selectedYears['2028'] && (
                  <Bar
                    dataKey="2028"
                    stackId={chartMode === 'stacked' ? 'top20' : undefined}
                    fill={yearColors['2028']}
                    radius={[3, 3, 0, 0]}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 3. Bottom 2-Column Split: Quarterly Curve & Dynamic Preventive Diagnostics */}
      {quarterlyForecast && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Left: Curva de Sazonalidade Trimestral */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-6 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  Curva de Sazonalidade Trimestral (Real vs Projetado {selectedYear})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Comparativo trimestral entre faturamento realizado, meta e curva de projeção
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Realizado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-600 inline-block" /> Meta
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Projeção
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={quarterlyCurveData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    width={62}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b0f17',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => {
                      const map: Record<string, string> = {
                        realizado: 'Realizado',
                        meta: 'Meta Trimestral',
                        projetado: isSazonal ? 'Projeção (Sazonal)' : 'Projeção (Run-Rate)',
                      };
                      return [formatBRL(value), map[name] || name];
                    }}
                  />
                  <Bar dataKey="realizado" name="realizado" fill="#10b981" radius={[4, 4, 0, 0]} barSize={34} />
                  <Bar dataKey="meta" name="meta" fill="#475569" radius={[4, 4, 0, 0]} barSize={34} />
                  <Line
                    type="monotone"
                    dataKey="projetado"
                    name="projetado"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#38bdf8', stroke: '#0b0f17', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right: Diagnóstico Preventivo */}
          <div className="bg-[#111722] border border-slate-800/90 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold uppercase tracking-wide text-white">
                  Diagnóstico Preventivo — Modelo Dinâmico
                </h3>
                <div className="flex items-center bg-[#0b0f17] p-0.5 rounded-lg border border-slate-800">
                  <button
                    onClick={() => setProjectionMethod('sazonal')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                      isSazonal ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Sazonalidade
                  </button>
                  <button
                    onClick={() => setProjectionMethod('runRate')}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                      !isSazonal ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Run-Rate
                  </button>
                </div>
              </div>

              {/* Highlight Forecast Bar */}
              <div
                className={`px-4 py-3 rounded-lg border mb-4 font-mono tabular-nums text-sm font-bold ${
                  activeGap === 0
                    ? 'bg-emerald-950/35 border-emerald-700/50 text-emerald-300'
                    : pctPrevisaoMeta >= 85
                    ? 'bg-amber-950/35 border-amber-700/50 text-amber-300'
                    : 'bg-rose-950/35 border-rose-700/50 text-rose-300'
                }`}
              >
                PREVISÃO FINAL {selectedYear}: {formatBRL(activePrevisao)} ({pctPrevisaoMeta.toFixed(1)}% DA META)
              </div>

              {/* Dynamic Real-Time Insights */}
              <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                {syllas && (
                  <p>
                    <span className="text-emerald-400 font-semibold">Carteira Syllas + SK-G:</span> Faturamento
                    consolidado de{' '}
                    <strong className="text-white font-mono tabular-nums">
                      {formatBRL(syllas.realizadoConsolidado)}
                    </strong>{' '}
                    ({formatPercent(syllas.atingimentoReal, 1)} da meta), sustentado pelas contas principais{' '}
                    <strong className="text-white">
                      {topTwoClients.map((c) => c.nome.split(' ')[0]).join(' e ') || 'Top 20'}
                    </strong>
                    .
                  </p>
                )}

                <p>
                  <span className="text-blue-400 font-semibold">Ritmo Anual ({quarterlyForecast.mesesLancadosTotal}/12 meses):</span>{' '}
                  Média mensal de{' '}
                  <strong className="text-white font-mono tabular-nums">
                    {formatBRL(quarterlyForecast.mediaMensalRealizada)}
                  </strong>
                  , projetando fechamento em{' '}
                  <strong className="text-white font-mono tabular-nums">{formatBRL(activePrevisao)}</strong> frente à
                  meta de{' '}
                  <strong className="text-white font-mono tabular-nums">{formatBRL(metaAnual)}</strong>.
                </p>

                {lowSellerAlert ? (
                  <p className="text-rose-300">
                    <span className="font-semibold text-rose-400">Alerta de Pipeline:</span>{' '}
                    {lowSellerAlert.label} apresenta{' '}
                    <strong className="font-mono tabular-nums">{formatPercent(lowSellerAlert.atingimento, 1)}</strong>{' '}
                    da meta anual ({formatBRL(lowSellerAlert.realizadoTotal)}). Recomenda-se revisão imediata de
                    orçamentos em aberto e contas em ociosidade ({summary.contasEmAlerta} contas Top 20 em alerta).
                  </p>
                ) : (
                  <p className="text-emerald-300">
                    <span className="font-semibold text-emerald-400">Equilíbrio Comercial:</span> Todos os canais
                    comerciais ativos mantêm tração consistente com as metas do ciclo {selectedYear}.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap justify-between items-center text-[11px] text-slate-400 gap-2">
              <span>Base Top 20: {summary.totalBaseCount} contas · Recálculo reativo automático</span>
              <span className="font-mono tabular-nums text-slate-300">
                Pico Histórico: {formatCompactBRL(summary.picoHistoricoTotal)}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* 4. Interactive Filter Toolbar for Detailed Table */}
      <section className="bg-[#111722] border border-slate-800/90 rounded-xl p-4 flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Buscar cliente, ID ou cidade..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-[#0b0f17] text-white text-xs px-3 py-2 pl-8 rounded-lg border border-slate-700/80 outline-none focus:border-blue-500 w-56"
            />
            <svg
              className="w-4 h-4 text-slate-500 absolute left-2.5 top-2.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 font-semibold text-[11px]">Cluster:</span>
            <select
              value={filterCluster}
              onChange={(e) => setFilterCluster(e.target.value)}
              className="bg-[#0b0f17] text-white text-xs px-3 py-1.5 rounded-lg border border-slate-700/80 outline-none"
            >
              {summary.availableClusters.map((cl) => (
                <option key={cl} value={cl}>
                  {cl}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-400 font-semibold text-[11px]">Ordenar:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as Top20SortOption)}
              className="bg-[#0b0f17] text-amber-400 text-xs px-3 py-1.5 rounded-lg border border-slate-700/80 outline-none font-semibold"
            >
              <option value="ranking">Ranking / Projeção 2026</option>
              <option value="2025">Maior Faturamento 2025</option>
              <option value="2024">Faturamento 2024</option>
              <option value="acumulado">Acumulado Histórico (2022–2025)</option>
              <option value="nome">Nome do Cliente (A–Z)</option>
            </select>
          </div>
        </div>

        <div>
          {!confirmRestore ? (
            <button
              onClick={() => setConfirmRestore(true)}
              className="px-3 py-1.5 text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-950/60 border border-rose-900/50 rounded-lg transition-colors whitespace-nowrap"
              title="Recarrega a base completa original com todos os clientes Top 20"
            >
              Restaurar Base Top 20
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-[#0b0f17] px-3 py-1 rounded-lg border border-rose-800/60">
              <span className="text-[11px] font-semibold text-amber-300">Resetar edições?</span>
              <button
                onClick={handleConfirmRestore}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-[11px] font-bold"
              >
                Confirmar
              </button>
              <button
                onClick={() => setConfirmRestore(false)}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[11px] font-semibold"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 5. Complete Analytical Table - Full Top 20 Clients */}
      <section className="bg-[#111722] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="flex flex-wrap justify-between items-center px-6 py-4 border-b border-slate-800/80 gap-2">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Tabela Completa de Gestão Estratégica (Top 20 Clientes)
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Detalhamento integral de faturamento histórico, variação YoY e projeções 2026–2028
            </p>
          </div>
          <span className="text-xs text-slate-300 font-mono tabular-nums">
            {filteredClients.length} / {summary.totalBaseCount} contas listadas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0b0f17] text-slate-400 text-[10px] uppercase font-bold tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-3 text-center">Rank</th>
                <th className="py-3 px-3">Cliente / Razão Social</th>
                <th className="py-3 px-3">Cluster</th>
                <th className="py-3 px-3 text-right">2022</th>
                <th className="py-3 px-3 text-right">2023</th>
                <th className="py-3 px-3 text-right">2024</th>
                <th className="py-3 px-3 text-right text-amber-400">2025</th>
                <th className="py-3 px-3 text-right">YoY 25/24</th>
                <th className="py-3 px-3 text-right text-emerald-400">Projeção 2026</th>
                {selectedYears['2027'] && <th className="py-3 px-3 text-right text-blue-400">Proj 2027</th>}
                {selectedYears['2028'] && <th className="py-3 px-3 text-right text-violet-400">Proj 2028</th>}
                <th className="py-3 px-3 text-right">Share 2026</th>
                <th className="py-3 px-3 text-center">Classificação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {filteredClients.map((client, idx) => (
                <tr key={client.id || idx} className="hover:bg-slate-800/35 transition-colors">
                  <td className="py-3 px-3 text-center font-semibold text-slate-500 font-sans">
                    #{client.rank2026 || idx + 1}
                  </td>
                  <td className="py-3 px-3 font-sans font-semibold text-white whitespace-nowrap">
                    <div>{client.nome}</div>
                    <span className="text-[10px] font-normal text-slate-500 font-mono">
                      ID {client.id} · {client.cidade}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-sans text-slate-400 whitespace-nowrap">{client.cluster}</td>
                  <td className="py-3 px-3 text-right text-slate-400">{formatBRL(client.val2022)}</td>
                  <td className="py-3 px-3 text-right text-slate-400">{formatBRL(client.val2023)}</td>
                  <td className="py-3 px-3 text-right text-slate-400">{formatBRL(client.val2024)}</td>
                  <td className="py-3 px-3 text-right text-amber-400 font-semibold">{formatBRL(client.val2025)}</td>
                  <td className="py-3 px-3 text-right">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        client.yoy25vs24 >= 0 ? 'text-emerald-400 bg-emerald-950/40' : 'text-rose-400 bg-rose-950/40'
                      }`}
                    >
                      {client.val2024 > 0 ? (client.yoy25vs24 > 0 ? '+' : '') + formatPercent(client.yoy25vs24, 1) : '-'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400 font-semibold">
                    {formatBRL(client.projection2026)}
                  </td>
                  {selectedYears['2027'] && (
                    <td className="py-3 px-3 text-right text-blue-400">{formatBRL(client.projection2027)}</td>
                  )}
                  {selectedYears['2028'] && (
                    <td className="py-3 px-3 text-right text-violet-400">{formatBRL(client.projection2028)}</td>
                  )}
                  <td className="py-3 px-3 text-right text-slate-300">{formatPercent(client.shareTotal2026, 1)}</td>
                  <td className="py-3 px-3 text-center whitespace-nowrap font-sans">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${client.relevanciaBadgeColor}`}>
                      {client.relevancia}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#0b0f17] text-white font-bold font-mono tabular-nums border-t-2 border-slate-700 text-xs">
              <tr>
                <td className="py-3.5 px-3 text-center text-amber-400 font-sans uppercase">Total</td>
                <td className="py-3.5 px-3 font-sans" colSpan={2}>
                  Soma das {filteredClients.length} contas exibidas
                </td>
                <td className="py-3.5 px-3 text-right text-slate-400">{formatBRL(totals.total2022)}</td>
                <td className="py-3.5 px-3 text-right text-slate-400">{formatBRL(totals.total2023)}</td>
                <td className="py-3.5 px-3 text-right text-slate-400">{formatBRL(totals.total2024)}</td>
                <td className="py-3.5 px-3 text-right text-amber-400">{formatBRL(totals.total2025)}</td>
                <td className="py-3.5 px-3 text-right text-emerald-400">
                  {totals.total2024 > 0 ? formatPercent(((totals.total2025 - totals.total2024) / totals.total2024) * 100, 1) : '-'}
                </td>
                <td className="py-3.5 px-3 text-right text-emerald-400 font-bold">{formatBRL(totals.totalProj2026)}</td>
                {selectedYears['2027'] && (
                  <td className="py-3.5 px-3 text-right text-blue-400">{formatBRL(totals.totalProj2027)}</td>
                )}
                {selectedYears['2028'] && (
                  <td className="py-3.5 px-3 text-right text-violet-400">{formatBRL(totals.totalProj2028)}</td>
                )}
                <td className="py-3.5 px-3 text-right">{formatPercent(filteredShare2026, 1)}</td>
                <td className="py-3.5 px-3 text-center font-sans text-slate-400">{filteredClients.length} contas</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* 6. Opportunity Cost Summary */}
      <section className="bg-[#111722] border border-slate-800/90 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-rose-400">
            Custo de Oportunidade e Monitoramento de Contas
          </h3>
          <p className="text-slate-300 mt-1.5 text-xs leading-relaxed max-w-4xl">
            A projeção consolidada das {summary.totalBaseCount} contas Top 20 soma{' '}
            <strong className="text-white font-mono tabular-nums">{formatBRL(summary.totalProj2026)}</strong>, com{' '}
            <strong className="text-rose-400">{summary.contasEmAlerta} contas em alerta de recuo/ociosidade</strong> e{' '}
            <strong className="text-emerald-400">{summary.contasEmExpansao} contas em expansão ou recuperação</strong>.
          </p>
        </div>
        <div className="shrink-0 text-left md:text-right">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 block">Custo Oportunidade Mensal</span>
          <span className="text-xl font-bold font-mono tabular-nums text-amber-400">
            {formatBRL(summary.custoOportunidadeMensal)}
          </span>
        </div>
      </section>
    </div>
  );
};
