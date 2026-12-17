import React, { useState, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { calculateYoYComparison, formatBRL, parseMoney } from '../utils/biMeasures';
import { MetaMensalRow } from '../../types';

export const YoYComparison = ({ metas }: { metas: MetaMensalRow[] }) => {
  const [selectedYears, setSelectedYears] = useState(['2024', '2025', '2026']);
  const [chartType, setChartType] = useState('line');

  const { chartData, totalsByYear, yoyTotal26vs25 } = useMemo(() => {
    return calculateYoYComparison(metas, selectedYears);
  }, [metas, selectedYears]);

  const toggleYear = (year: string) => {
    setSelectedYears((prev) =>
      prev.includes(year) ? prev.filter((y) => y !== year) : [...prev, year]
    );
  };

  const colors: Record<string, string> = {
    '2024': '#94a3b8',
    '2025': '#eab308',
    '2026': '#10b981',
    '2027': '#3b82f6',
    '2028': '#8b5cf6',
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#0b0f17] border border-slate-700 p-3.5 rounded-xl shadow-2xl text-xs">
          <p className="text-white font-bold mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex justify-between gap-6 mb-1 font-mono tabular-nums">
              <span style={{ color: entry.color }} className="font-semibold">
                {entry.name}
              </span>
              <span className="text-white font-semibold">{formatBRL(entry.value)}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-5">
      <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Análise de Sazonalidade e Crescimento (YoY / MoM)
            </p>
            <h2 className="text-white font-bold text-xl lg:text-2xl tracking-tight mt-1">
              Faturamento Mensal — Comparação 2024–2028
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1 bg-[#0b0f17] p-1 rounded-lg border border-slate-800">
              {['2024', '2025', '2026', '2027', '2028'].map((year) => (
                <button
                  key={year}
                  onClick={() => toggleYear(year)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedYears.includes(year)
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                  style={selectedYears.includes(year) ? { borderBottom: `2px solid ${colors[year]}` } : {}}
                >
                  {year}
                </button>
              ))}
            </div>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value)}
              className="bg-[#0b0f17] text-white text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 outline-none"
            >
              <option value="line">Linhas (Tendência)</option>
              <option value="bar">Barras Agrupadas</option>
            </select>
          </div>
        </div>

        <div className="h-[420px] w-full bg-[#0b0f17] p-5 rounded-xl border border-slate-800/80 relative">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'line' ? (
              <LineChart data={chartData} margin={{ top: 16, right: 20, left: 10, bottom: 5 }}>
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
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ paddingTop: '16px', fontSize: '12px' }} />
                {['2024', '2025', '2026', '2027', '2028'].map((year) =>
                  selectedYears.includes(year) && (
                    <Line
                      key={year}
                      type="monotone"
                      dataKey={year}
                      name={year}
                      stroke={colors[year]}
                      strokeWidth={2.5}
                      dot={{ r: 3.5, strokeWidth: 2 }}
                      activeDot={{ r: 5.5 }}
                      connectNulls={false}
                    />
                  )
                )}
              </LineChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 16, right: 20, left: 10, bottom: 5 }}>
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
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ paddingTop: '16px', fontSize: '12px' }} />
                {['2024', '2025', '2026', '2027', '2028'].map((year) =>
                  selectedYears.includes(year) && (
                    <Bar
                      key={year}
                      dataKey={year}
                      name={year}
                      fill={colors[year]}
                      radius={[4, 4, 0, 0]}
                    />
                  )
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90 overflow-hidden flex flex-col">
        <h2 className="text-white font-bold text-sm uppercase tracking-wider mb-4 border-b border-slate-800/80 pb-3">
          Valores Mensais e Comparações (YoY)
        </h2>
        <div className="flex-1 overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-[#0b0f17] text-slate-400 text-[10px] uppercase font-bold tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">Mês</th>
                {selectedYears.map((year) => (
                  <th key={year} className="px-4 py-3 text-right" style={{ color: colors[year] }}>
                    {year}
                  </th>
                ))}
                {selectedYears.includes('2025') && selectedYears.includes('2026') && (
                  <th className="px-4 py-3 text-right text-emerald-400">YoY 26 vs 25</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
              {chartData.map((row, idx) => {
                const v25 = parseMoney(row['2025']);
                const v26 = parseMoney(row['2026']);
                const yoy = v25 > 0 && v26 > 0 ? ((v26 - v25) / v25) * 100 : null;

                return (
                  <tr key={idx} className="hover:bg-slate-800/35">
                    <td className="px-4 py-3 font-sans font-semibold text-white">{row.month}</td>
                    {selectedYears.map((year) => (
                      <td key={year} className="px-4 py-3 text-right">
                        {row[year] ? formatBRL(parseMoney(row[year])) : <span className="text-slate-600">—</span>}
                      </td>
                    ))}
                    {selectedYears.includes('2025') && selectedYears.includes('2026') && (
                      <td className="px-4 py-3 text-right">
                        {yoy !== null ? (
                          <span className={yoy >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                            {yoy > 0 ? '+' : ''}{yoy.toFixed(1)}%
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              <tr className="bg-[#0b0f17] border-t-2 border-slate-700 font-bold">
                <td className="px-4 py-3 font-sans uppercase tracking-wider text-amber-400">TOTAL</td>
                {selectedYears.map((year) => {
                  const total = totalsByYear[year] || 0;
                  return (
                    <td key={year} className="px-4 py-3 text-right text-white">
                      {total > 0 ? formatBRL(total) : '-'}
                    </td>
                  );
                })}
                {selectedYears.includes('2025') && selectedYears.includes('2026') && (
                  <td className="px-4 py-3 text-right font-bold">
                    {yoyTotal26vs25 !== null ? (
                      <span className={yoyTotal26vs25 >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        {yoyTotal26vs25 > 0 ? '+' : ''}{yoyTotal26vs25.toFixed(1)}%
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
