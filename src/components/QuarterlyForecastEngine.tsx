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

  // Distribution chart data: Realized vs Target vs Projected
  const chartDataViability = useMemo(() => {
    return forecast.quarters.map((q) => ({
      name: q.nome.split(' ')[0] + ' Trim',
      realizado: q.realizado,
      meta: q.meta,
      projetado: q.projetado,
      desvio: q.desvio,
      atingimento: q.atingimentoProjetado,
      status: q.status,
    }));
  }, [forecast.quarters]);

  // Historical YoY for selected quarter (2022 to current year)
  const chartDataHistoricalQuarter = useMemo(() => {
    const histYears = [2022, 2023, 2024, 2025, selectedYear];
    return histYears.map((yr) => {
      const entry = quarterlyHistory.find((d) => d.ano === yr && d.trimestre === selectedQuarterFilter);
      return {
        year: String(yr),
        faturamento: entry?.faturamento || 0,
        metaHistorica: forecast.avgTrimestralHistorica[selectedQuarterFilter] || 0,
      };
    });
  }, [quarterlyHistory, selectedQuarterFilter, selectedYear, forecast.avgTrimestralHistorica]);

  const activeQuarterData = forecast.quarters.find((q) => q.trimestre === selectedQuarterFilter);
  const prevYearQuarterData = quarterlyHistory.find(
    (d) => d.ano === selectedYear - 1 && d.trimestre === selectedQuarterFilter
  )?.faturamento || 0;

  const yoyGrowthQuarter = prevYearQuarterData > 0 && activeQuarterData
    ? ((activeQuarterData.realizado - prevYearQuarterData) / prevYearQuarterData) * 100
    : 0;

  return (
    <div className="space-y-8 animate-in slide-in-from-right duration-500">
      {/* 1. Header & Dynamic Year Forecast KPI */}
      <section className="bg-gradient-to-br from-[#0a0c10] via-[#0f141d] to-[#161f2e] p-8 rounded-3xl border border-gray-800 shadow-2xl">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-6 border-b border-gray-800/80 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-3 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/40 text-[10px] font-black uppercase tracking-widest rounded-full">
                📈 Motor Dinâmico de Projeção
              </span>
              <span className="px-3 py-1 bg-gray-800 text-gray-300 text-[10px] font-mono font-bold rounded-full">
                Ano Vigente: {selectedYear}
              </span>
            </div>
            <h2 className="text-3xl font-black italic text-white uppercase tracking-tighter">
              ANÁLISE TRIMESTRAL E PREVISÃO DE FECHAMENTO ({selectedYear})
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              Cálculo reativo em tempo real baseado nos lançamentos efetivos da base e na sazonalidade histórica ponderada.
            </p>
          </div>

          {/* Dynamic Forecast Card Box */}
          <div className="bg-gray-950/90 p-5 rounded-2xl border border-gray-800 flex flex-wrap items-center gap-6 shadow-xl">
            <div className="text-right">
              <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-0.5">
                Previsão de Fechamento ({selectedYear})
              </p>
              <p
                className="text-3xl lg:text-4xl font-black font-mono"
                style={{ color: forecast.statusColor }}
              >
                {formatBRL(
                  projectionMethod === 'sazonal'
                    ? forecast.previsaoFechamentoDinamica
                    : forecast.previsaoFechamentoRunRate
                )}
              </p>
              <p className="text-[9px] text-gray-500 font-mono mt-0.5">
                {forecast.mesesLancadosTotal}/12 meses com faturamento lançado
              </p>
            </div>

            <div className="w-px h-12 bg-gray-800 hidden sm:block"></div>

            <div>
              <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1">
                Status vs Meta Anual
              </p>
              <div className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-full inline-block animate-pulse"
                  style={{ backgroundColor: forecast.statusColor }}
                ></span>
                <span
                  className="font-black text-sm uppercase font-sans tracking-wide"
                  style={{ color: forecast.statusColor }}
                >
                  {forecast.statusGeral}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mt-1 font-mono">
                {forecast.gapPrevisaoMeta > 0
                  ? `GAP: -${formatBRL(forecast.gapPrevisaoMeta)}`
                  : `Superavit: +${formatBRL(forecast.saldoPrevisaoMeta)}`}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Quarterly Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {forecast.quarters.map((q) => (
            <div
              key={q.trimestre}
              onClick={() => setSelectedQuarterFilter(q.trimestre)}
              className={`p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                selectedQuarterFilter === q.trimestre
                  ? 'bg-[#151c28] border-blue-500 ring-1 ring-blue-500/50 shadow-lg'
                  : 'bg-[#0f141c] border-gray-800/80 hover:border-gray-700'
              }`}
            >
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs font-black uppercase text-white tracking-wider">
                  {q.trimestre} Trimestre
                </span>
                <span
                  className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: `${q.statusColor}20`,
                    borderColor: `${q.statusColor}40`,
                    color: q.statusColor,
                  }}
                >
                  {q.isCompleto ? 'Fechado' : `${q.mesesLancados}/3 Meses`}
                </span>
              </div>

              <div className="space-y-1.5 font-mono text-xs">
                <div className="flex justify-between text-gray-400">
                  <span>Realizado:</span>
                  <strong className="text-white">{formatBRL(q.realizado)}</strong>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Meta Planejada:</span>
                  <span className="text-gray-300">{formatBRL(q.meta)}</span>
                </div>
                <div className="flex justify-between text-gray-400 border-t border-gray-800 pt-1">
                  <span>Projetado:</span>
                  <strong style={{ color: q.statusColor }}>{formatBRL(q.projetado)}</strong>
                </div>
              </div>

              {/* Progress bar */}
              <div className="mt-3 w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-700"
                  style={{
                    width: `${Math.min(q.atingimentoProjetado, 100)}%`,
                    backgroundColor: q.statusColor,
                  }}
                ></div>
              </div>

              <div className="flex justify-between items-center mt-2 text-[10px] text-gray-400 font-mono">
                <span>Atingimento:</span>
                <strong style={{ color: q.statusColor }}>
                  {formatPercent(q.atingimentoProjetado, 1)}
                </strong>
              </div>
            </div>
          ))}
        </div>

        {/* Chart: Viability Curve & Diagnostic Column */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3 bg-gray-950/60 p-6 rounded-2xl border border-gray-800">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-white font-black italic text-sm uppercase tracking-wider">
                📊 Curva Trimestral de Viabilidade (Realizado vs Meta vs Projeção)
              </h3>
              <div className="flex gap-2 text-[10px] font-bold">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-emerald-500 rounded"></span> Realizado</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-blue-500 rounded"></span> Meta</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-amber-500 rounded"></span> Projeção</span>
              </div>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataViability} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                  <XAxis dataKey="name" stroke="#666" fontSize={11} tick={{ fill: '#888', fontWeight: 'bold' }} />
                  <YAxis stroke="#444" fontSize={10} width={80} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px' }}
                    formatter={(v: number, name: string) => {
                      const labels: Record<string, string> = {
                        realizado: 'Faturamento Realizado',
                        meta: 'Meta Planejada',
                        projetado: 'Projeção Run-Rate / Sazonal',
                      };
                      return [formatBRL(v), labels[name] || name];
                    }}
                  />
                  <Bar dataKey="realizado" name="realizado" fill="#10b981" radius={[4, 4, 0, 0]} barSize={32} />
                  <Bar dataKey="meta" name="meta" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={32} />
                  <Bar dataKey="projetado" name="projetado" fill="#f59e0b" opacity={0.8} radius={[4, 4, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Diagnostic Sidebar */}
          <div className="bg-gray-950/80 p-6 rounded-2xl border border-gray-800 flex flex-col justify-between">
            <div>
              <h3 className="text-white font-black italic mb-4 text-xs tracking-widest uppercase text-gray-400 border-b border-gray-800 pb-2">
                🤖 Diagnóstico Analítico em Tempo Real
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed italic mb-4">
                {forecast.diagnosticoTexto}
              </p>

              <div className="space-y-3 pt-3 border-t border-gray-800 text-xs">
                <div className="flex justify-between text-gray-400">
                  <span>Meta Anual Contratada:</span>
                  <strong className="text-white font-mono">{formatBRL(forecast.metaAnual)}</strong>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Realizado Acumulado:</span>
                  <strong className="text-emerald-400 font-mono">{formatBRL(forecast.totalRealizadoAno)}</strong>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>GAP para a Meta:</span>
                  <strong className="text-red-400 font-mono">{formatBRL(forecast.gapPrevisaoMeta)}</strong>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-800/80">
              <label className="text-[10px] text-gray-500 font-bold uppercase block mb-1.5">
                Método de Projeção:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setProjectionMethod('sazonal')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition-all ${
                    projectionMethod === 'sazonal'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-white'
                  }`}
                >
                  Sazonalidade
                </button>
                <button
                  onClick={() => setProjectionMethod('runRate')}
                  className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition-all ${
                    projectionMethod === 'runRate'
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-white'
                  }`}
                >
                  Run-Rate Linear
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Sazonalidade Comparativa Isolada (T-RAY YoY) */}
      <section className="bg-gray-900 p-8 rounded-3xl border border-gray-800 shadow-2xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 border-b border-gray-800 pb-6 gap-4">
          <div>
            <h2 className="text-white font-bold italic text-xl uppercase tracking-wider flex items-center gap-2">
              🔬 T-RAY: Comparativo Direto na Sazonalidade (YoY do {selectedQuarterFilter} Trimestre)
            </h2>
            <p className="text-gray-400 text-xs mt-1">
              Análise cruzada de faturamento por trimestre contra a média histórica (2022 a {selectedYear}).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 font-bold uppercase">Trimestre:</span>
            <div className="flex gap-1.5 bg-gray-950 p-1.5 rounded-xl border border-gray-800">
              {(['1º', '2º', '3º', '4º'] as const).map((q) => (
                <button
                  key={q}
                  onClick={() => setSelectedQuarterFilter(q)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    selectedQuarterFilter === q
                      ? 'bg-red-600 text-white shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartDataHistoricalQuarter} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                  <XAxis dataKey="year" stroke="#666" fontSize={11} tick={{ fill: '#888', fontWeight: 'bold' }} />
                  <YAxis stroke="#444" fontSize={10} width={80} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#000', border: '1px solid #333', borderRadius: '12px' }}
                    formatter={(v: number, name: string) => [
                      formatBRL(v),
                      name === 'faturamento' ? 'Faturamento Realizado' : 'Média Histórica Base-Line',
                    ]}
                  />
                  <Bar dataKey="faturamento" name="faturamento" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={44} />
                  <Line type="step" dataKey="metaHistorica" name="metaHistorica" stroke="#10b981" strokeWidth={3} strokeDasharray="5 5" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 text-[11px] font-bold mt-2">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-blue-500 rounded"></span> Faturamento do Trimestre</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-1 bg-emerald-500 inline-block"></span> Média Histórica Base-Line</span>
            </div>
          </div>

          {/* Quarter KPI Insight Box */}
          <div className="bg-gray-950 border border-gray-800 rounded-2xl p-6">
            <h3 className="text-white font-black italic mb-6 text-xs tracking-widest uppercase text-gray-500 border-b border-gray-800 pb-3">
              Performance: {selectedQuarterFilter} Trimestre
            </h3>
            <div className="flex justify-between items-center mb-6">
              <div>
                <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Atual ({selectedYear})</p>
                <p className="text-white font-black text-xl font-mono">
                  {formatBRL(activeQuarterData?.realizado || 0)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-gray-500 text-[10px] font-bold uppercase mb-1">Ano Anterior ({selectedYear - 1})</p>
                <p className="text-gray-400 font-bold text-sm font-mono">
                  {formatBRL(prevYearQuarterData)}
                </p>
              </div>
            </div>

            <div className={`p-5 rounded-xl border ${
              (activeQuarterData?.realizado || 0) > 0
                ? yoyGrowthQuarter >= 0
                  ? 'bg-emerald-950/20 border-emerald-900/50'
                  : 'bg-red-950/20 border-red-900/50'
                : 'bg-gray-900 border-gray-800'
            }`}>
              <p className="text-[10px] uppercase font-black text-gray-400">Variação YoY ({selectedQuarterFilter} Trimestre)</p>
              <p className={`text-4xl font-black mt-2 font-mono ${
                (activeQuarterData?.realizado || 0) === 0
                  ? 'text-gray-600'
                  : yoyGrowthQuarter >= 0
                  ? 'text-emerald-400'
                  : 'text-red-400'
              }`}>
                {(activeQuarterData?.realizado || 0) === 0 ? '--' : (yoyGrowthQuarter > 0 ? '+' : '') + yoyGrowthQuarter.toFixed(1) + '%'}
              </p>
              <p className="text-[10px] italic text-gray-400 mt-3">
                {yoyGrowthQuarter >= 0
                  ? '✅ Trimestre com desempenho superior ou em linha com o ano anterior.'
                  : '⚠️ Trimestre abaixo do volume do ano anterior; acione alinhamento de campanhas.'}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
