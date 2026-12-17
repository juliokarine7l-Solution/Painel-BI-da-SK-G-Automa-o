import React, { useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { SyllasConsolidatedMetrics, formatBRL, formatPercent } from '../utils/biMeasures';

interface SyllasConsolidatedCardProps {
  metrics: SyllasConsolidatedMetrics;
}

export const SyllasConsolidatedCard: React.FC<SyllasConsolidatedCardProps> = ({ metrics }) => {
  const [showTable, setShowTable] = useState(false);

  const isSuperado = metrics.realizadoConsolidado >= metrics.metaConsolidada;
  const shareSyllasClamped = Math.min(Math.max(metrics.shareSyllas, 0), 100);
  const shareSKGClamped = Math.min(Math.max(metrics.shareSKG, 0), 100);

  return (
    <div className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-slate-800/80">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            Indicador Consolidado · Syllas (Direto) + SK-G (Orçamentos Internos)
          </p>
          <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight mt-1">
            Performance Real — Syllas (Syllas + SK-G)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Os clientes sob a sigla <span className="text-amber-400 font-mono font-semibold">SK-G</span> pertencem à carteira do Syllas, com orçamentos elaborados internamente (<span className="text-slate-300 font-mono">jundiai@skgautomacao.com.br</span>).
          </p>
        </div>

        {/* Right KPI & Status */}
        <div className="flex items-center gap-5 shrink-0">
          <div className="text-right">
            <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Atingimento Real</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
              {formatPercent(metrics.atingimentoReal, 1)}
            </p>
          </div>
          <div className="w-px h-10 bg-slate-800" />
          <div>
            <span
              className="text-xs font-bold uppercase px-2.5 py-1 rounded border block text-center"
              style={{
                backgroundColor: `${metrics.statusColor}18`,
                borderColor: `${metrics.statusColor}45`,
                color: metrics.statusColor,
              }}
            >
              {metrics.status}
            </span>
            <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-1 text-center">
              Direto: {formatPercent(metrics.atingimentoDireto, 1)}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Metric Columns separated cleanly by hairline dividers (no nested boxes) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 py-5 border-b border-slate-800/80">
        <div>
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
            Realizado Consolidado
          </p>
          <p className="text-2xl font-bold text-white font-mono tabular-nums">
            {formatBRL(metrics.realizadoConsolidado)}
          </p>
          <div className="mt-2 text-[11px] text-slate-400 flex flex-col gap-0.5 font-mono tabular-nums">
            <span>
              Syllas Direto: <strong className="text-emerald-400">{formatBRL(metrics.realizadoSyllas)}</strong>
            </span>
            <span>
              Funil SK-G: <strong className="text-amber-400">{formatBRL(metrics.realizadoSKG)}</strong>
            </span>
          </div>
        </div>

        <div className="lg:border-l lg:border-slate-800/80 lg:pl-6">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
            Meta Consolidada
          </p>
          <p className="text-2xl font-bold text-white font-mono tabular-nums">
            {formatBRL(metrics.metaConsolidada)}
          </p>
          <div className="mt-2 text-[11px] text-slate-400 flex flex-col gap-0.5 font-mono tabular-nums">
            <span>
              Meta Syllas: <span className="text-slate-300">{formatBRL(metrics.metaSyllas)}</span>
            </span>
            <span>
              Meta SK-G:{' '}
              {metrics.metaSKG > 0 ? (
                <span className="text-amber-300">{formatBRL(metrics.metaSKG)}</span>
              ) : (
                <span className="text-slate-400">R$ 0,00 (Compartilhada)</span>
              )}
            </span>
          </div>
        </div>

        <div className="lg:border-l lg:border-slate-800/80 lg:pl-6">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
            {isSuperado ? 'Excedente da Meta' : 'Saldo / GAP para a Meta'}
          </p>
          <p className={`text-2xl font-bold font-mono tabular-nums ${isSuperado ? 'text-emerald-400' : 'text-amber-400'}`}>
            {formatBRL(Math.abs(metrics.gapConsolidado))}
          </p>
          <div className="mt-2 text-[11px] text-slate-400 flex flex-col gap-0.5 font-mono tabular-nums">
            <span>
              Status:{' '}
              <strong className={isSuperado ? 'text-emerald-400' : 'text-amber-400'}>
                {isSuperado ? 'Meta Superada' : 'Faltante no Ano'}
              </strong>
            </span>
            <span>
              Média Mensal: <strong className="text-white">{formatBRL(metrics.ticketMedioMensal)}</strong>
            </span>
          </div>
        </div>

        <div className="lg:border-l lg:border-slate-800/80 lg:pl-6">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-2">
            Composição da Carteira
          </p>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums mb-2">
            <span className="text-emerald-400 font-semibold">{formatPercent(metrics.shareSyllas, 1)} Direto</span>
            <span className="text-amber-400 font-semibold">{formatPercent(metrics.shareSKG, 1)} SK-G</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full transition-all"
              style={{ width: `${shareSyllasClamped}%` }}
              title={`Syllas Direto: ${formatPercent(metrics.shareSyllas)}`}
            />
            <div
              className="bg-amber-500 h-full transition-all"
              style={{ width: `${shareSKGClamped}%` }}
              title={`Funil SK-G: ${formatPercent(metrics.shareSKG)}`}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {metrics.mesesComLancamento} meses com faturamento ativo em 2026
          </p>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="pt-5">
        <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
          <h3 className="text-xs text-slate-200 font-bold uppercase tracking-wider">
            Evolução Mensal Consolidada (Syllas Direto vs SK-G Interno)
          </h3>
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-sm inline-block" /> Syllas (Direto)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-amber-500 rounded-sm inline-block" /> SK-G (Funil Interno)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-white inline-block" /> Meta Mensal
            </span>
            <button
              onClick={() => setShowTable(!showTable)}
              className="ml-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              {showTable ? 'Ocultar Tabela' : 'Ver Tabela Mensal'}
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={metrics.monthlyBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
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
                formatter={(v: number, name: string) => {
                  const labelMap: Record<string, string> = {
                    syllas: 'Syllas (Direto)',
                    skg: 'SK-G (Funil Interno)',
                    total: 'Total Consolidado',
                    metaMensal: 'Meta Mensal',
                  };
                  return [formatBRL(v), labelMap[name] || name];
                }}
              />
              <Bar dataKey="syllas" name="syllas" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar dataKey="skg" name="skg" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="metaMensal" name="metaMensal" stroke="#e2e8f0" strokeWidth={2} strokeDasharray="4 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Optional Monthly Table View */}
      {showTable && (
        <div className="overflow-x-auto mt-4 pt-4 border-t border-slate-800/80">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0b0f17] text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Mês</th>
                <th className="py-2.5 px-3 text-right">Syllas (Direto)</th>
                <th className="py-2.5 px-3 text-right">SK-G (Funil Interno)</th>
                <th className="py-2.5 px-3 text-right text-white font-bold">Total Consolidado</th>
                <th className="py-2.5 px-3 text-right">Meta Proporcional</th>
                <th className="py-2.5 px-3 text-right">% Atingimento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {metrics.monthlyBreakdown.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-800/35">
                  <td className="py-2.5 px-3 font-sans font-semibold text-white">{row.month}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-400">{formatBRL(row.syllas)}</td>
                  <td className="py-2.5 px-3 text-right text-amber-400">{formatBRL(row.skg)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-white">{formatBRL(row.total)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{formatBRL(row.metaMensal)}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-bold ${
                      row.atingimentoMensal >= 100
                        ? 'text-emerald-400'
                        : row.atingimentoMensal >= 70
                        ? 'text-amber-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {row.total > 0 ? formatPercent(row.atingimentoMensal, 1) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
