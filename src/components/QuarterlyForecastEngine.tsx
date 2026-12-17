import React, { useState, useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { calculateQuarterlyForecast, formatBRL, formatPercent } from '../utils/biMeasures';

interface QuarterlyForecastEngineProps {
  metas: any[];
  quarterlyHistory: any[];
  selectedYear: number;
}

export const QuarterlyForecastEngine: React.FC<QuarterlyForecastEngineProps> = ({
  metas,
  quarterlyHistory,
  selectedYear = 2026,
}) => {
  const [selectedQuarterFilter, setSelectedQuarterFilter] = useState<'1º' | '2º' | '3º' | '4º'>('1º');
  const [projectionMethod, setProjectionMethod] = useState<'sazonal' | 'runRate'>('sazonal');

  const forecast = useMemo(() => {
    return calculateQuarterlyForecast(metas, quarterlyHistory, selectedYear);
  }, [metas, quarterlyHistory, selectedYear]);

  const isSazonal = projectionMethod === 'sazonal';
  const activePrevisaoAnual = isSazonal
    ? forecast.previsaoFechamentoSazonal
    : forecast.previsaoFechamentoRunRate;
  const activeGapAnual = isSazonal ? forecast.gapPrevisaoMeta : forecast.gapRunRateMeta;
  const activeSaldoAnual = isSazonal ? forecast.saldoPrevisaoMeta : forecast.saldoRunRateMeta;
  const activeStatusGeral = isSazonal ? forecast.statusGeral : forecast.statusGeralRunRate;
  const activeStatusColor = isSazonal ? forecast.statusColor : forecast.statusColorRunRate;
  const activeDiagnostico = isSazonal ? forecast.diagnosticoTexto : forecast.diagnosticoTextoRunRate;

  const chartDataViability = useMemo(() => {
    return forecast.quarters.map((q) => {
      const projetadoAtivo = isSazonal ? q.projetadoSazonal : q.projetadoRunRate;
      const desvioAtivo = isSazonal ? q.desvioSazonal : q.desvioRunRate;
      const atingAtivo = isSazonal ? q.atingimentoProjetadoSazonal : q.atingimentoProjetadoRunRate;
      return {
        name: q.nome.split(' ')[0] + ' Trim',
        realizado: q.realizado,
        meta: q.meta,
        projetado: projetadoAtivo,
        desvio: desvioAtivo,
        atingimento: atingAtivo,
        status: isSazonal ? q.status : q.statusRunRate,
      };
    });
  }, [forecast.quarters, isSazonal]);

  const chartDataHistoricalQuarter = useMemo(() => {
    const histYears = [2022, 2023, 2024, 2025, selectedYear];
    return histYears.map((yr) => {
      const entry = quarterlyHistory.find(
        (d) => Number(d.ano) === yr && d.trimestre === selectedQuarterFilter
      );
      return {
        year: String(yr),
        faturamento: Number(entry?.faturamento) || 0,
        metaHistorica: forecast.avgTrimestralHistorica[selectedQuarterFilter] || 0,
      };
    });
  }, [quarterlyHistory, selectedQuarterFilter, selectedYear, forecast.avgTrimestralHistorica]);

  const activeQuarterData = forecast.quarters.find((q) => q.trimestre === selectedQuarterFilter);
  const prevYearQuarterData =
    Number(
      quarterlyHistory.find(
        (d) => Number(d.ano) === selectedYear - 1 && d.trimestre === selectedQuarterFilter
      )?.faturamento
    ) || 0;

  const yoyGrowthQuarter =
    prevYearQuarterData > 0 && activeQuarterData
      ? ((activeQuarterData.realizado - prevYearQuarterData) / prevYearQuarterData) * 100
      : 0;

  const totalRealizadoTrimestres = forecast.quarters.reduce((acc, q) => acc + q.realizado, 0);
  const totalMetaTrimestres = forecast.quarters.reduce((acc, q) => acc + q.meta, 0);
  const totalProjetadoTrimestres = forecast.quarters.reduce(
    (acc, q) => acc + (isSazonal ? q.projetadoSazonal : q.projetadoRunRate),
    0
  );
  const totalDesvioTrimestres = totalProjetadoTrimestres - totalMetaTrimestres;

  return (
    <div className="space-y-5">
      {/* 1. Header & Dynamic Year Forecast KPI */}
      <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-6 border-b border-slate-800/80 pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
              Motor Dinâmico de Projeção · Ano {selectedYear} · {isSazonal ? 'Sazonalidade Ponderada' : 'Run-Rate Linear'}
            </p>
            <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight mt-1">
              Análise Trimestral e Previsão de Fechamento ({selectedYear})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Cálculo reativo aos lançamentos de {selectedYear}, combinando acumulado realizado com projeção dos meses restantes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 shrink-0">
            <div className="text-left lg:text-right">
              <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">
                Previsão de Fechamento ({selectedYear})
              </p>
              <p className="text-2xl lg:text-3xl font-bold font-mono tabular-nums mt-0.5" style={{ color: activeStatusColor }}>
                {formatBRL(activePrevisaoAnual)}
              </p>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                {forecast.mesesLancadosTotal}/12 meses · Média {formatBRL(forecast.mediaMensalRealizada)}/mês
              </p>
            </div>

            <div className="w-px h-12 bg-slate-800 hidden sm:block" />

            <div>
              <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
                Status vs Meta Anual
              </p>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: activeStatusColor }} />
                <span className="font-bold text-sm uppercase tracking-wide" style={{ color: activeStatusColor }}>
                  {activeStatusGeral}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 font-mono tabular-nums">
                {activeGapAnual > 0 ? `GAP: -${formatBRL(activeGapAnual)}` : `Superávit: +${formatBRL(activeSaldoAnual)}`}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Quarterly Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {forecast.quarters.map((q) => {
            const qProjetado = isSazonal ? q.projetadoSazonal : q.projetadoRunRate;
            const qDesvio = isSazonal ? q.desvioSazonal : q.desvioRunRate;
            const qAtingimento = isSazonal
              ? q.atingimentoProjetadoSazonal
              : q.atingimentoProjetadoRunRate;
            const qStatusColor = isSazonal ? q.statusColor : q.statusColorRunRate;
            const qDesvioPercent = q.meta > 0 ? (qDesvio / q.meta) * 100 : 0;

            return (
              <div
                key={q.trimestre}
                onClick={() => setSelectedQuarterFilter(q.trimestre)}
                className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                  selectedQuarterFilter === q.trimestre
                    ? 'bg-[#161e2e] border-blue-500/80'
                    : 'bg-[#0b0f17] border-slate-800/80 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <span className="text-xs font-bold uppercase text-white tracking-wider block">
                      {q.trimestre} Trimestre
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">{q.meses.join(' · ')}</span>
                  </div>
                  <span
                    className="text-[10px] font-bold uppercase px-2 py-0.5 rounded border"
                    style={{
                      backgroundColor: `${qStatusColor}18`,
                      borderColor: `${qStatusColor}45`,
                      color: qStatusColor,
                    }}
                  >
                    {q.isCompleto ? 'Fechado' : `${q.mesesLancados}/3 Meses`}
                  </span>
                </div>

                <div className="space-y-1.5 font-mono tabular-nums text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Realizado</span>
                    <strong className="text-white">{formatBRL(q.realizado)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Meta Planejada</span>
                    <span className="text-slate-300">{formatBRL(q.meta)}</span>
                  </div>
                  <div className="flex justify-between text-slate-400 border-t border-slate-800/80 pt-1">
                    <span>Projeção</span>
                    <strong style={{ color: qStatusColor }}>{formatBRL(qProjetado)}</strong>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Desvio / Var.</span>
                    <strong className={qDesvio >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {qDesvio >= 0 ? '+' : ''}
                      {formatBRL(qDesvio)} ({qDesvioPercent >= 0 ? '+' : ''}
                      {qDesvioPercent.toFixed(1)}%)
                    </strong>
                  </div>
                </div>

                <div className="mt-3 w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${Math.min(Math.max(qAtingimento, 0), 100)}%`,
                      backgroundColor: qStatusColor,
                    }}
                  />
                </div>

                <div className="flex justify-between items-center mt-2 text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>Real: {formatPercent(q.atingimentoReal, 1)}</span>
                  <span>
                    Proj:{' '}
                    <strong style={{ color: qStatusColor }}>{formatPercent(qAtingimento, 1)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Chart: Viability Curve & Diagnostic Column */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 mb-6 items-stretch">
          <div className="lg:col-span-3 bg-[#0b0f17] p-5 rounded-xl border border-slate-800/80">
            <div className="flex flex-wrap justify-between items-center mb-4 gap-2">
              <h3 className="text-white font-bold text-sm uppercase tracking-wide">
                Curva Trimestral de Viabilidade (Realizado vs Meta vs Projeção)
              </h3>
              <div className="flex gap-4 text-[11px] font-medium text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-sm inline-block" /> Realizado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-blue-500 rounded-sm inline-block" /> Meta
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-amber-500 rounded-sm inline-block" /> Projeção (
                  {isSazonal ? 'Sazonal' : 'Run-Rate'})
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataViability} margin={{ top: 16, right: 16, left: 0, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    width={70}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b0f17', border: '1px solid #334155', borderRadius: '10px', fontSize: '12px' }}
                    formatter={(v: number, name: string) => {
                      const labels: Record<string, string> = {
                        realizado: 'Faturamento Realizado',
                        meta: 'Meta Planejada',
                        projetado: isSazonal ? 'Projeção (Sazonalidade)' : 'Projeção (Run-Rate Linear)',
                      };
                      return [formatBRL(v), labels[name] || name];
                    }}
                  />
                  <Bar dataKey="realizado" name="realizado" fill="#10b981" radius={[4, 4, 0, 0]} barSize={28} />
                  <Bar dataKey="meta" name="meta" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={28} />
                  <Bar dataKey="projetado" name="projetado" fill="#f59e0b" opacity={0.85} radius={[4, 4, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Diagnostic Sidebar */}
          <div className="bg-[#0b0f17] p-5 rounded-xl border border-slate-800/80 flex flex-col justify-between">
            <div>
              <h3 className="font-bold mb-3 text-xs tracking-wider uppercase text-slate-300 border-b border-slate-800 pb-2">
                Diagnóstico Analítico em Tempo Real
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">{activeDiagnostico}</p>

              <div className="space-y-2 pt-3 border-t border-slate-800 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-slate-400">
                  <span>Meta Anual</span>
                  <strong className="text-white">{formatBRL(forecast.metaAnual)}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Realizado</span>
                  <strong className="text-emerald-400">{formatBRL(forecast.totalRealizadoAno)}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Previsão</span>
                  <strong style={{ color: activeStatusColor }}>{formatBRL(activePrevisaoAnual)}</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>{activeGapAnual > 0 ? 'GAP' : 'Superávit'}</span>
                  <strong className={activeGapAnual > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                    {activeGapAnual > 0 ? `-${formatBRL(activeGapAnual)}` : `+${formatBRL(activeSaldoAnual)}`}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-800/80">
              <label className="text-[11px] text-slate-400 font-semibold uppercase block mb-2">
                Método de Projeção
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setProjectionMethod('sazonal')}
                  className={`px-2 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                    isSazonal
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-[#111722] text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  Sazonalidade
                </button>
                <button
                  onClick={() => setProjectionMethod('runRate')}
                  className={`px-2 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                    !isSazonal
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-[#111722] text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  Run-Rate Linear
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabela Analítica Trimestral Detalhada */}
        <div className="bg-[#0b0f17] rounded-xl border border-slate-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap justify-between items-center gap-2">
            <h3 className="text-white font-bold text-sm uppercase tracking-wide">
              Matriz Detalhada por Trimestre ({selectedYear}) — Realizado, Meta, Projeção &amp; Desvio
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Base: {isSazonal ? 'Sazonalidade Histórica (2022–2025)' : 'Média Mensal Linear (Run-Rate)'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-[#0e131d] text-slate-400 text-[10px] uppercase font-bold tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Trimestre</th>
                  <th className="py-3 px-4">Cobertura</th>
                  <th className="py-3 px-4 text-right">Realizado</th>
                  <th className="py-3 px-4 text-right">Meta / Planejado</th>
                  <th className="py-3 px-4 text-right text-amber-400">Projeção Fechamento</th>
                  <th className="py-3 px-4 text-right">Desvio / Variação</th>
                  <th className="py-3 px-4 text-right">% Ating. Real</th>
                  <th className="py-3 px-4 text-right">% Ating. Proj.</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                {forecast.quarters.map((q) => {
                  const proj = isSazonal ? q.projetadoSazonal : q.projetadoRunRate;
                  const desv = isSazonal ? q.desvioSazonal : q.desvioRunRate;
                  const atingProj = isSazonal ? q.atingimentoProjetadoSazonal : q.atingimentoProjetadoRunRate;
                  const st = isSazonal ? q.status : q.statusRunRate;
                  const stColor = isSazonal ? q.statusColor : q.statusColorRunRate;

                  return (
                    <tr
                      key={q.trimestre}
                      onClick={() => setSelectedQuarterFilter(q.trimestre)}
                      className={`hover:bg-slate-800/35 cursor-pointer transition-colors ${
                        selectedQuarterFilter === q.trimestre ? 'bg-blue-950/20' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-sans font-semibold text-white">{q.nome}</td>
                      <td className="py-3 px-4 font-sans text-slate-400">
                        {q.mesesLancados}/3 meses ({formatPercent(q.historicoShare * 100, 1)} peso hist.)
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-400 font-semibold">{formatBRL(q.realizado)}</td>
                      <td className="py-3 px-4 text-right text-slate-300">{formatBRL(q.meta)}</td>
                      <td className="py-3 px-4 text-right font-semibold" style={{ color: stColor }}>
                        {formatBRL(proj)}
                      </td>
                      <td className={`py-3 px-4 text-right font-semibold ${desv >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {desv >= 0 ? '+' : ''}
                        {formatBRL(desv)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-300">{formatPercent(q.atingimentoReal, 1)}</td>
                      <td className="py-3 px-4 text-right font-semibold" style={{ color: stColor }}>
                        {formatPercent(atingProj, 1)}
                      </td>
                      <td className="py-3 px-4 text-center font-sans">
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border"
                          style={{
                            backgroundColor: `${stColor}18`,
                            borderColor: `${stColor}45`,
                            color: stColor,
                          }}
                        >
                          {st}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#0e131d] border-t-2 border-slate-700 font-mono tabular-nums font-bold text-xs text-white">
                <tr>
                  <td className="py-3.5 px-4 font-sans text-blue-400 uppercase" colSpan={2}>
                    Total Consolidado ({selectedYear})
                  </td>
                  <td className="py-3.5 px-4 text-right text-emerald-400">{formatBRL(totalRealizadoTrimestres)}</td>
                  <td className="py-3.5 px-4 text-right text-white">{formatBRL(totalMetaTrimestres)}</td>
                  <td className="py-3.5 px-4 text-right" style={{ color: activeStatusColor }}>
                    {formatBRL(totalProjetadoTrimestres)}
                  </td>
                  <td className={`py-3.5 px-4 text-right ${totalDesvioTrimestres >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {totalDesvioTrimestres >= 0 ? '+' : ''}
                    {formatBRL(totalDesvioTrimestres)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {formatPercent(totalMetaTrimestres > 0 ? (totalRealizadoTrimestres / totalMetaTrimestres) * 100 : 0, 1)}
                  </td>
                  <td className="py-3.5 px-4 text-right" style={{ color: activeStatusColor }}>
                    {formatPercent(totalMetaTrimestres > 0 ? (totalProjetadoTrimestres / totalMetaTrimestres) * 100 : 0, 1)}
                  </td>
                  <td className="py-3.5 px-4 text-center font-sans">
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border"
                      style={{
                        backgroundColor: `${activeStatusColor}18`,
                        borderColor: `${activeStatusColor}45`,
                        color: activeStatusColor,
                      }}
                    >
                      {activeStatusGeral}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* 2. Sazonalidade Comparativa Isolada (T-RAY YoY) */}
      <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 border-b border-slate-800/80 pb-4 gap-4">
          <div>
            <h2 className="text-white font-bold text-base lg:text-lg uppercase tracking-wide">
              T-Ray: Comparativo Direto de Sazonalidade (YoY do {selectedQuarterFilter} Trimestre)
            </h2>
            <p className="text-slate-400 text-xs mt-1">
              Análise cruzada de faturamento por trimestre contra a média histórica (2022 a {selectedYear}).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 font-semibold uppercase">Trimestre:</span>
            <div className="flex gap-1 bg-[#0b0f17] p-1 rounded-lg border border-slate-800">
              {(['1º', '2º', '3º', '4º'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => setSelectedQuarterFilter(q)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                    selectedQuarterFilter === q
                      ? 'bg-red-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartDataHistoricalQuarter} margin={{ top: 16, right: 16, left: 0, bottom: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="year" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    width={72}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b0f17', border: '1px solid #334155', borderRadius: '10px', fontSize: '12px' }}
                    formatter={(v: number, name: string) => [
                      formatBRL(v),
                      name === 'faturamento' ? 'Faturamento Realizado' : 'Média Histórica Base-Line',
                    ]}
                  />
                  <Bar dataKey="faturamento" name="faturamento" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={42} />
                  <Line type="step" dataKey="metaHistorica" name="metaHistorica" stroke="#10b981" strokeWidth={2.5} strokeDasharray="5 5" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 text-[11px] font-medium text-slate-300 mt-2">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-blue-500 rounded-sm inline-block" /> Faturamento do Trimestre
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-500 inline-block" /> Média Histórica Base-Line
              </span>
            </div>
          </div>

          <div className="bg-[#0b0f17] border border-slate-800/80 rounded-xl p-5">
            <h3 className="font-bold mb-5 text-xs tracking-wider uppercase text-slate-400 border-b border-slate-800 pb-2.5">
              Performance: {selectedQuarterFilter} Trimestre
            </h3>
            <div className="flex justify-between items-center mb-5">
              <div>
                <p className="text-slate-400 text-[11px] font-semibold uppercase mb-1">Atual ({selectedYear})</p>
                <p className="text-white font-bold text-xl font-mono tabular-nums">
                  {formatBRL(activeQuarterData?.realizado || 0)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500 text-[11px] font-semibold uppercase mb-1">Ano Anterior ({selectedYear - 1})</p>
                <p className="text-slate-300 font-semibold text-sm font-mono tabular-nums">
                  {formatBRL(prevYearQuarterData)}
                </p>
              </div>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                (activeQuarterData?.realizado || 0) > 0
                  ? yoyGrowthQuarter >= 0
                    ? 'bg-emerald-950/20 border-emerald-800/50'
                    : 'bg-rose-950/20 border-rose-800/50'
                  : 'bg-[#111722] border-slate-800'
              }`}
            >
              <p className="text-[11px] uppercase font-bold text-slate-400">
                Variação YoY ({selectedQuarterFilter} Trimestre)
              </p>
              <p
                className={`text-3xl font-bold mt-1.5 font-mono tabular-nums ${
                  (activeQuarterData?.realizado || 0) === 0
                    ? 'text-slate-500'
                    : yoyGrowthQuarter >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {(activeQuarterData?.realizado || 0) === 0
                  ? '--'
                  : (yoyGrowthQuarter > 0 ? '+' : '') + yoyGrowthQuarter.toFixed(1) + '%'}
              </p>
              <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                {(activeQuarterData?.realizado || 0) === 0
                  ? 'Aguardando lançamentos de faturamento para este trimestre.'
                  : yoyGrowthQuarter >= 0
                  ? 'Trimestre com desempenho superior ou em linha com o ano anterior.'
                  : 'Trimestre abaixo do volume do ano anterior; acione alinhamento comercial.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
