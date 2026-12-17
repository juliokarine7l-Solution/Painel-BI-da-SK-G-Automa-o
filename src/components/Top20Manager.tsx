import React, { useState, useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { calculateTop20Analytics, Top20SortOption, formatBRL, formatPercent } from '../utils/biMeasures';

interface Top20ManagerProps {
  gestaoTop20: any;
  onRestoreBase: () => void;
}

export const Top20Manager: React.FC<Top20ManagerProps> = ({ gestaoTop20, onRestoreBase }) => {
  const [sortBy, setSortBy] = useState<Top20SortOption>('ranking');
  const [filterCluster, setFilterCluster] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedYears, setSelectedYears] = useState<Record<string, boolean>>({
    '2022': true,
    '2023': true,
    '2024': true,
    '2025': true,
    '2026': true,
    '2027': false,
    '2028': false,
  });

  const summary = useMemo(() => {
    return calculateTop20Analytics(gestaoTop20, sortBy, filterCluster);
  }, [gestaoTop20, sortBy, filterCluster]);

  const filteredClients = useMemo(() => {
    if (!searchTerm.trim()) return summary.clients;
    const term = searchTerm.toLowerCase();
    return summary.clients.filter((c) =>
      c.nome.toLowerCase().includes(term) ||
      c.cidade.toLowerCase().includes(term) ||
      String(c.id).includes(term)
    );
  }, [summary.clients, searchTerm]);

  // Chart data for all 20+ clients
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

  const clusters = ['TODOS', 'Jundiaí', 'RMC', 'Interior Norte', 'Sorocaba / ABC'];

  const yearColors: Record<string, string> = {
    '2022': '#ef4444',
    '2023': '#f97316',
    '2024': '#9ca3af',
    '2025': '#facc15',
    '2026': '#10b981',
    '2027': '#3b82f6',
    '2028': '#8b5cf6',
  };

  const CustomChartTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const client = payload[0]?.payload;
      return (
        <div className="bg-gray-950 border border-gray-700 p-4 rounded-xl shadow-2xl text-xs max-w-sm">
          <div className="border-b border-gray-800 pb-2 mb-2">
            <p className="text-white font-black text-sm uppercase">{client?.fullName}</p>
            <p className="text-gray-400 text-[10px]">Cluster: {client?.cluster} | Status: <span className="text-amber-400 font-bold">{client?.relevancia}</span></p>
          </div>
          <div className="space-y-1 font-mono">
            {payload.map((entry: any, i: number) => (
              <div key={i} className="flex justify-between items-center gap-4">
                <span className="flex items-center gap-1.5" style={{ color: entry.color }}>
                  <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: entry.color }}></span>
                  {entry.name}:
                </span>
                <span className="text-white font-bold">{formatBRL(entry.value)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-2 border-t border-gray-800 text-[10px] text-gray-400 flex justify-between">
            <span>YoY 25/24: <strong className={client?.yoy25vs24 >= 0 ? 'text-emerald-400' : 'text-red-400'}>{formatPercent(client?.yoy25vs24, 1)}</strong></span>
            <span>Share 2026: <strong className="text-emerald-400">{formatPercent(client?.share2026, 1)}</strong></span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* 1. Top KPI Summary */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 shadow-xl">
          <p className="text-[10px] text-gray-400 uppercase font-black tracking-wider">Meta Anual 2026</p>
          <p className="text-xl lg:text-2xl font-black mt-2 text-white font-mono">{formatBRL(summary.metaAnual2026)}</p>
          <p className="text-[9px] text-gray-500 mt-1">Alvo Corporativo SK-G</p>
        </div>

        <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 shadow-xl">
          <p className="text-[10px] text-gray-400 uppercase font-black tracking-wider">Projeção Top 20 (2026)</p>
          <p className="text-xl lg:text-2xl font-black mt-2 text-emerald-400 font-mono">{formatBRL(summary.totalProj2026)}</p>
          <p className="text-[9px] text-gray-500 mt-1">Soma das 20 contas chave</p>
        </div>

        <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 shadow-xl">
          <p className="text-[10px] text-gray-400 uppercase font-black tracking-wider">Custo Oportunidade Mensal</p>
          <p className="text-xl lg:text-2xl font-black mt-2 text-amber-500 font-mono">{formatBRL(summary.custoOportunidadeMensal)}</p>
          <p className="text-[9px] text-gray-500 mt-1">Gap de ociosidade em contas</p>
        </div>

        <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 shadow-xl">
          <p className="text-[10px] text-gray-400 uppercase font-black tracking-wider">Target Recuperação</p>
          <p className="text-xl lg:text-2xl font-black mt-2 text-blue-400 font-mono">{formatBRL(5660172)}</p>
          <p className="text-[9px] text-gray-500 mt-1">Volume de pico histórico</p>
        </div>

        <div className="bg-gray-950 p-5 rounded-2xl border border-red-900/50 shadow-xl flex flex-col justify-center items-center">
          <button
            onClick={onRestoreBase}
            className="w-full h-full text-[10px] font-black text-red-400 hover:text-white hover:bg-red-950/40 p-2 rounded-xl transition-all flex flex-col items-center justify-center gap-1.5"
            title="Recarrega a base completa original com todos os 20 clientes"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            RESTAURAR BASE T20 ORIGINAL
          </button>
        </div>
      </section>

      {/* 2. Interactive Controls Toolbar */}
      <section className="bg-gray-900 p-5 rounded-2xl border border-gray-800 flex flex-wrap justify-between items-center gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search box */}
          <div className="relative">
            <input
              type="text"
              placeholder="Buscar cliente ou cidade..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-gray-950 text-white text-xs px-3 py-2 pl-8 rounded-xl border border-gray-700 outline-none focus:border-red-500 w-56"
            />
            <svg className="w-4 h-4 text-gray-500 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Cluster filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-gray-400 font-bold uppercase text-[10px]">Cluster:</span>
            <select
              value={filterCluster}
              onChange={(e) => setFilterCluster(e.target.value)}
              className="bg-gray-950 text-white text-xs px-3 py-1.5 rounded-xl border border-gray-700 outline-none"
            >
              {clusters.map((cl) => (
                <option key={cl} value={cl}>{cl}</option>
              ))}
            </select>
          </div>

          {/* Sort selector */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-gray-400 font-bold uppercase text-[10px]">Ordenar por:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as Top20SortOption)}
              className="bg-gray-950 text-white text-xs px-3 py-1.5 rounded-xl border border-gray-700 outline-none font-bold text-amber-400"
            >
              <option value="ranking">Ranking / Projeção 2026</option>
              <option value="2025">Maior Faturamento 2025</option>
              <option value="2024">Faturamento 2024</option>
              <option value="acumulado">Acumulado Histórico (2022-2025)</option>
              <option value="nome">Nome do Cliente (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Year toggle buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-gray-500 text-[10px] font-black uppercase mr-1">Anos:</span>
          {Object.keys(yearColors).map((yr) => (
            <button
              key={yr}
              onClick={() => toggleYear(yr)}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all border ${
                selectedYears[yr]
                  ? 'bg-gray-800 text-white border-transparent'
                  : 'bg-transparent text-gray-600 border-gray-800 hover:text-gray-400'
              }`}
              style={selectedYears[yr] ? { borderBottom: `2px solid ${yearColors[yr]}` } : {}}
            >
              {yr === '2026' ? '2026 Proj' : yr}
            </button>
          ))}
        </div>
      </section>

      {/* 3. Behavioral Chart - Full Top 20 Clients */}
      <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-2xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-2 border-b border-gray-800 pb-4">
          <div>
            <h2 className="text-white font-black italic text-xl uppercase tracking-wider flex items-center gap-2">
              <span>🏆 Clientes Top 20 — Performance Histórica e Projeção (2022–2028)</span>
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Visualização completa dos {filteredClients.length} clientes da carteira estratégica com ordenação dinâmica.
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-gray-400">Total 2025: <strong className="text-amber-400 font-mono">{formatBRL(summary.total2025)}</strong></span>
            <span className="text-xs text-gray-400 ml-4">Total Proj 2026: <strong className="text-emerald-400 font-mono">{formatBRL(summary.totalProj2026)}</strong></span>
          </div>
        </div>

        {/* Scrollable Container to ensure all 20 clients are legibly rendered */}
        <div className="overflow-x-auto pb-4">
          <div style={{ minWidth: `${Math.max(1000, chartData.length * 55)}px`, height: 460 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 85 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                <XAxis
                  dataKey="shortName"
                  stroke="#9ca3af"
                  interval={0}
                  angle={-45}
                  textAnchor="end"
                  fontSize={10}
                  tick={{ fill: '#f3f4f6', fontWeight: 'bold' }}
                />
                <YAxis
                  stroke="#9ca3af"
                  tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                  fontSize={10}
                  width={85}
                />
                <Tooltip content={<CustomChartTooltip />} />
                {selectedYears['2022'] && <Bar dataKey="2022" fill={yearColors['2022']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2023'] && <Bar dataKey="2023" fill={yearColors['2023']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2024'] && <Bar dataKey="2024" fill={yearColors['2024']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2025'] && <Bar dataKey="2025" fill={yearColors['2025']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2026'] && <Bar dataKey="2026" fill={yearColors['2026']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2027'] && <Bar dataKey="2027" fill={yearColors['2027']} radius={[3, 3, 0, 0]} />}
                {selectedYears['2028'] && <Bar dataKey="2028" fill={yearColors['2028']} radius={[3, 3, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart Legend */}
        <div className="flex flex-wrap justify-center gap-5 mt-3 text-[11px] font-bold border-t border-gray-800/80 pt-4">
          {Object.keys(yearColors).map((yr) => (
            selectedYears[yr] && (
              <div key={yr} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: yearColors[yr] }}></div>
                <span className="text-gray-300">{yr === '2026' ? '2026 (Projeção)' : yr}</span>
              </div>
            )
          ))}
        </div>
      </section>

      {/* 4. Complete Analytical Table - Full 20 Clients */}
      <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-white font-black italic text-lg uppercase tracking-wider">
            📋 Tabela Completa de Gestão Estratégica (Top 20 Clientes)
          </h3>
          <span className="text-xs text-gray-400 bg-gray-950 px-3 py-1 rounded-full border border-gray-800">
            {filteredClients.length} contas listadas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-300">
            <thead className="bg-gray-950 text-gray-400 text-[10px] uppercase font-bold tracking-wider border-b border-gray-800">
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
                <th className="py-3 px-3 text-right">Share 2026</th>
                <th className="py-3 px-3 text-center">Classificação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {filteredClients.map((client, idx) => (
                <tr key={client.id} className="hover:bg-gray-800/40 transition-colors">
                  <td className="py-3 px-3 text-center font-bold text-gray-500 font-sans">#{client.rank2026 || idx + 1}</td>
                  <td className="py-3 px-3 font-sans font-bold text-white whitespace-nowrap">
                    <div>{client.nome}</div>
                    <span className="text-[10px] font-normal text-gray-500 font-mono">ID: {client.id} • {client.cidade}</span>
                  </td>
                  <td className="py-3 px-3 font-sans text-gray-400 whitespace-nowrap">{client.cluster}</td>
                  <td className="py-3 px-3 text-right text-gray-400">{formatBRL(client.val2022)}</td>
                  <td className="py-3 px-3 text-right text-gray-400">{formatBRL(client.val2023)}</td>
                  <td className="py-3 px-3 text-right text-gray-400">{formatBRL(client.val2024)}</td>
                  <td className="py-3 px-3 text-right text-amber-400 font-bold">{formatBRL(client.val2025)}</td>
                  <td className="py-3 px-3 text-right">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${client.yoy25vs24 >= 0 ? 'text-emerald-400 bg-emerald-950/40' : 'text-red-400 bg-red-950/40'}`}>
                      {client.val2024 > 0 ? (client.yoy25vs24 > 0 ? '+' : '') + formatPercent(client.yoy25vs24, 1) : '-'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right text-emerald-400 font-bold">{formatBRL(client.projection2026)}</td>
                  <td className="py-3 px-3 text-right text-gray-300">{formatPercent(client.shareTotal2026, 1)}</td>
                  <td className="py-3 px-3 text-center whitespace-nowrap font-sans">
                    <span className={`px-2 py-1 text-[9px] font-black uppercase rounded-full border ${client.relevanciaBadgeColor}`}>
                      {client.relevancia}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            {/* Totals Footer */}
            <tfoot className="bg-gray-950 text-white font-bold font-mono border-t-2 border-gray-700 text-xs">
              <tr>
                <td className="py-3 px-3 text-center text-amber-400 font-sans uppercase">TOTAL</td>
                <td className="py-3 px-3 font-sans" colSpan={2}>Soma das contas Top 20</td>
                <td className="py-3 px-3 text-right text-gray-400">{formatBRL(summary.total2022)}</td>
                <td className="py-3 px-3 text-right text-gray-400">{formatBRL(summary.total2023)}</td>
                <td className="py-3 px-3 text-right text-gray-400">{formatBRL(summary.total2024)}</td>
                <td className="py-3 px-3 text-right text-amber-400">{formatBRL(summary.total2025)}</td>
                <td className="py-3 px-3 text-right text-emerald-400">
                  {summary.total2024 > 0 ? formatPercent(((summary.total2025 - summary.total2024) / summary.total2024) * 100, 1) : '-'}
                </td>
                <td className="py-3 px-3 text-right text-emerald-400 font-black">{formatBRL(summary.totalProj2026)}</td>
                <td className="py-3 px-3 text-right">100%</td>
                <td className="py-3 px-3 text-center font-sans text-gray-400">{summary.clients.length} contas</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* 5. Opportunity Cost & Strategic Diagnosis */}
      <section className="bg-gray-900 p-8 rounded-2xl border border-dashed border-red-500/30 flex flex-col md:flex-row items-center gap-6">
        <div className="bg-red-500/10 p-4 rounded-full flex-shrink-0">
          <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div>
          <h3 className="text-red-500 font-black italic text-xl uppercase">Análise de Custo de Oportunidade e Alerta de Contas</h3>
          <p className="text-gray-300 max-w-3xl mt-2 text-sm leading-relaxed">
            A projeção consolidada das contas Top 20 totaliza <span className="text-white font-bold">{formatBRL(summary.totalProj2026)}</span>.
            Atualmente existem <span className="text-red-400 font-bold">{summary.contasEmAlerta} contas com sinal de recuo/alerta de ociosidade</span> e <span className="text-emerald-400 font-bold">{summary.contasEmExpansao} contas em expansão ou recuperação</span>.
            O custo de oportunidade mensal estimado na carteira é de <span className="text-amber-400 font-bold">{formatBRL(summary.custoOportunidadeMensal)}</span>.
          </p>
        </div>
      </section>
    </div>
  );
};
