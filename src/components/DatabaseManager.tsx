import React, { useRef, useMemo, useState } from 'react';
import { DataGrid } from './DataGrid';
import {
  checkDataIntegrity,
  exportCompleteDatabaseToJSON,
  exportTableToCSV,
  formatBRL,
  parseMoney,
  persistAllToStorage,
} from '../utils/biMeasures';
import {
  CustoLogisticaRow,
  GestaoTop20Data,
  MetaMensalRow,
  QuarterlyData,
  VendedorConfigItem,
  VendedorLancamentoRow,
} from '../../types';

interface DatabaseManagerProps {
  vendedoresConfig: VendedorConfigItem[];
  setVendedoresConfig: React.Dispatch<React.SetStateAction<VendedorConfigItem[]>>;
  metas: MetaMensalRow[];
  setMetas: React.Dispatch<React.SetStateAction<MetaMensalRow[]>>;
  vendedorData: VendedorLancamentoRow[];
  setVendedorData: React.Dispatch<React.SetStateAction<VendedorLancamentoRow[]>>;
  custos: CustoLogisticaRow[];
  setCustos: React.Dispatch<React.SetStateAction<CustoLogisticaRow[]>>;
  quarterlyHistory: QuarterlyData[];
  setQuarterlyHistory: React.Dispatch<React.SetStateAction<QuarterlyData[]>>;
  gestaoTop20: GestaoTop20Data;
  setGestaoTop20: React.Dispatch<React.SetStateAction<GestaoTop20Data>>;
  handleSave: () => void;
  onResetAll?: () => void;
  lastSavedAt?: string | null;
}

export const DatabaseManager: React.FC<DatabaseManagerProps> = ({
  vendedoresConfig,
  setVendedoresConfig,
  metas,
  setMetas,
  vendedorData,
  setVendedorData,
  custos,
  setCustos,
  quarterlyHistory,
  setQuarterlyHistory,
  gestaoTop20,
  setGestaoTop20,
  handleSave,
  onResetAll,
  lastSavedAt,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  const integrityReport = useMemo(() => {
    return checkDataIntegrity(metas, vendedorData, custos, gestaoTop20);
  }, [metas, vendedorData, custos, gestaoTop20]);

  const camozziTotals = useMemo(() => {
    const totalMetaDB = (custos || []).reduce((acc, r) => acc + parseMoney(r.metaCamozzi), 0);
    const totalRealizadoDB = (custos || []).reduce((acc, r) => acc + parseMoney(r.Camozzi), 0);
    const totalPercDB = totalMetaDB > 0 ? (totalRealizadoDB / totalMetaDB) * 100 : 0;
    const saldoDB = totalRealizadoDB - totalMetaDB;
    return { totalMetaDB, totalRealizadoDB, totalPercDB, saldoDB };
  }, [custos]);

  const flattenedTop20 = useMemo(
    () =>
      (gestaoTop20?.clientes || []).map((c) => ({
        id: c.id,
        nome: c.nome,
        cidade: c.cidade,
        cluster: c.cluster,
        relevancia: c.relevancia,
        'Histórico 2022': parseMoney(c.history?.['2022'] ?? c.history?.[2022]),
        'Histórico 2023': parseMoney(c.history?.['2023'] ?? c.history?.[2023]),
        'Histórico 2024': parseMoney(c.history?.['2024'] ?? c.history?.[2024]),
        'Histórico 2025': parseMoney(c.history?.['2025'] ?? c.history?.[2025]),
        projection2026: parseMoney(c.projection2026),
        projection2027: parseMoney(c.projection2027),
        projection2028: parseMoney(c.projection2028),
        x: c.x || 0,
        y: c.y || 0,
      })),
    [gestaoTop20]
  );

  const setFlattenedTop20 = (newData: any[]) => {
    const unflattened = newData.map((c, idx) => ({
      id: Number(c.id) || idx + 1,
      nome: String(c.nome || ''),
      cidade: String(c.cidade || ''),
      cluster: String(c.cluster || 'Jundiaí'),
      history: {
        '2022': parseMoney(c['Histórico 2022']),
        '2023': parseMoney(c['Histórico 2023']),
        '2024': parseMoney(c['Histórico 2024']),
        '2025': parseMoney(c['Histórico 2025']),
      },
      relevancia: String(c.relevancia || 'ESTABILIDADE'),
      projection2026: parseMoney(c.projection2026),
      projection2027: parseMoney(c.projection2027),
      projection2028: parseMoney(c.projection2028),
      x: parseMoney(c.x),
      y: parseMoney(c.y),
    }));
    setGestaoTop20({ ...gestaoTop20, clientes: unflattened });
  };

  const handleExportAllJSON = () => {
    exportCompleteDatabaseToJSON({
      vendedoresConfig,
      metas,
      vendedorData,
      custos,
      quarterlyHistory,
      gestaoTop20,
    });
    showFeedback('success', 'Backup completo exportado em JSON com sucesso!');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Estrutura de JSON inválida.');
        }

        const nextMetas = Array.isArray(parsed.metas) ? parsed.metas : metas;
        const nextVendedorData = Array.isArray(parsed.vendedorData) ? parsed.vendedorData : vendedorData;
        const nextVendedoresConfig = Array.isArray(parsed.vendedoresConfig)
          ? parsed.vendedoresConfig
          : vendedoresConfig;
        const nextCustos = Array.isArray(parsed.custos) ? parsed.custos : custos;
        const nextQuarterly = Array.isArray(parsed.quarterlyHistory)
          ? parsed.quarterlyHistory
          : quarterlyHistory;
        const nextTop20 =
          parsed.gestaoTop20 && Array.isArray(parsed.gestaoTop20.clientes)
            ? parsed.gestaoTop20
            : gestaoTop20;

        setMetas(nextMetas);
        setVendedorData(nextVendedorData);
        setVendedoresConfig(nextVendedoresConfig);
        setCustos(nextCustos);
        setQuarterlyHistory(nextQuarterly);
        setGestaoTop20(nextTop20);

        persistAllToStorage({
          vendedoresConfig: nextVendedoresConfig,
          metas: nextMetas,
          vendedorData: nextVendedorData,
          custos: nextCustos,
          quarterlyHistory: nextQuarterly,
          gestaoTop20: nextTop20,
        });

        showFeedback('success', 'Backup JSON validado, restaurado e sincronizado com sucesso!');
      } catch (err) {
        showFeedback('error', 'Erro ao importar arquivo JSON: ' + (err as Error).message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveClick = () => {
    handleSave();
    showFeedback('success', 'Todos os lançamentos foram validados e sincronizados!');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header & Title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800/80 pb-4 gap-4">
        <div>
          <h2 className="text-xl lg:text-2xl font-bold text-white tracking-tight">
            Gerenciador de Banco de Dados (Planilhas Nativas)
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Camada semântica unificada padrão Power BI · Auto-persistência local ativa
          </p>
        </div>

        {/* Global Database Export/Import Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportAllJSON}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Backup JSON
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold transition-colors border border-slate-700 whitespace-nowrap"
          >
            Restaurar JSON
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportJSON}
            accept=".json"
            className="hidden"
          />
          {onResetAll && (
            !confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3 py-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 rounded-lg text-xs font-semibold border border-rose-800/60 transition-colors whitespace-nowrap"
              >
                Padrão Original
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-rose-950 px-2.5 py-1 rounded-lg border border-rose-700">
                <span className="text-[11px] text-amber-300 font-semibold">Resetar tudo?</span>
                <button
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                    showFeedback('success', 'Todas as tabelas foram restauradas para o padrão original.');
                  }}
                  className="px-2 py-0.5 bg-rose-600 text-white text-[11px] font-bold rounded"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 bg-slate-800 text-slate-300 text-[11px] font-semibold rounded"
                >
                  Não
                </button>
              </div>
            )
          )}
          <button
            onClick={handleSaveClick}
            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap"
          >
            Salvar Lançamentos
          </button>
        </div>
      </div>

      {/* Inline Feedback Banner (no window.alert) */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
              : 'bg-rose-950/40 border-rose-700/60 text-rose-300'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white ml-4">
            ×
          </button>
        </div>
      )}

      {/* Data Integrity & Audit Card */}
      <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 font-semibold uppercase">Auditoria de Dados:</span>
            <span
              className="font-bold uppercase"
              style={{ color: integrityReport.statusColor }}
            >
              {integrityReport.status} ({integrityReport.score}% Integridade)
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono text-emerald-400 font-medium">Auto-Save Ativo</span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Última sincronização:{' '}
            <strong className="text-white font-mono tabular-nums">
              {lastSavedAt ? new Date(lastSavedAt).toLocaleString('pt-BR') : integrityReport.lastUpdate}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs font-mono tabular-nums">
          <div className="text-right">
            <span className="text-[10px] text-slate-400 uppercase block">Vendedores 2026</span>
            <strong className="text-white">{formatBRL(integrityReport.totalFaturamentoVendedores2026)}</strong>
          </div>
          <div className="border-l border-slate-800 pl-6 text-right">
            <span className="text-[10px] text-slate-400 uppercase block">Metas Mensais 2026</span>
            <strong className="text-emerald-400">{formatBRL(integrityReport.totalFaturamentoMetas2026)}</strong>
          </div>
        </div>
      </div>

      {integrityReport.issues.length > 0 && (
        <div className="bg-amber-950/20 border border-amber-900/50 p-4 rounded-xl text-xs text-amber-300">
          <strong className="font-bold block mb-1">⚠️ Observações da Auditoria:</strong>
          <ul className="list-disc pl-5 space-y-0.5">
            {integrityReport.issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Planilhas Nativas */}
      <div className="space-y-6">
        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Configuracao_Vendedores', vendedoresConfig)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Configuração de Vendedores (Campos ID, Label, Meta, Color)"
            data={vendedoresConfig}
            setData={setVendedoresConfig}
            onSave={handleSaveClick}
          />
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Metas_Mensais', metas)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Metas Mensais (r2026 sincronizado automaticamente com Vendedores)"
            data={metas}
            setData={setMetas}
            onSave={handleSaveClick}
          />
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Lancamentos_Vendedores', vendedorData)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Lançamentos de Vendedores"
            data={vendedorData}
            setData={setVendedorData}
            onSave={handleSaveClick}
          />
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Custos_Logistica', custos)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Custos e Logística"
            data={custos}
            setData={setCustos}
            onSave={handleSaveClick}
          />
        </div>

        {/* Desempenho Camozzi View */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl mt-4 overflow-hidden shadow-xl">
          <h3 className="text-white font-bold p-4 text-base italic border-b border-gray-800 flex justify-between items-center">
            <span>Desempenho Mensal (Matéria-Prima Camozzi)</span>
            <span className="text-xs text-gray-400 font-normal">Acompanhamento de compras de fábrica</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-400">
              <thead className="bg-[#1f2937] text-gray-400 text-xs uppercase font-bold">
                <tr>
                  <th className="px-4 py-3">MÊS</th>
                  <th className="px-4 py-3">META CAMOZZI</th>
                  <th className="px-4 py-3">REALIZADO</th>
                  <th className="px-4 py-3">% ATINGIMENTO</th>
                </tr>
              </thead>
              <tbody>
                {custos.map((row, i) => {
                  const meta = parseMoney(row.metaCamozzi);
                  const realizado = parseMoney(row.Camozzi);
                  const perc = meta > 0 ? (realizado / meta) * 100 : realizado > 0 ? 100 : 0;
                  const atingimentoClass =
                    perc >= 100 ? 'text-emerald-400' : perc >= 50 ? 'text-amber-500' : 'text-red-500';

                  return (
                    <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/50">
                      <td className="px-4 py-3 font-medium text-white">{row.mes}</td>
                      <td className="px-4 py-3 font-mono">{formatBRL(meta)}</td>
                      <td className="px-4 py-3 text-white font-mono">{formatBRL(realizado)}</td>
                      <td className={`px-4 py-3 font-black ${atingimentoClass}`}>{perc.toFixed(2)}%</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#111827] border-t-2 border-pink-500/60 text-xs font-bold text-gray-200">
                <tr>
                  <td className="px-4 py-3.5 text-pink-400 font-black uppercase tracking-wider">
                    TOTAL CONSOLIDADO
                  </td>
                  <td className="px-4 py-3.5 font-bold text-gray-200 font-mono text-sm">
                    {formatBRL(camozziTotals.totalMetaDB)}
                  </td>
                  <td className="px-4 py-3.5 text-emerald-400 font-black font-mono text-sm">
                    {formatBRL(camozziTotals.totalRealizadoDB)}
                  </td>
                  <td
                    className={`px-4 py-3.5 font-black text-sm ${
                      camozziTotals.totalPercDB >= 100
                        ? 'text-emerald-400'
                        : camozziTotals.totalPercDB >= 75
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {camozziTotals.totalPercDB.toFixed(2)}%
                  </td>
                </tr>
              </tfoot>
            </table>

            <div className="p-4 bg-gray-950/90 border-t border-gray-800 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="flex flex-col bg-gray-900/60 p-2.5 rounded-lg border border-gray-800">
                <span className="text-[10px] text-gray-400 uppercase font-bold">Valor Total da Meta</span>
                <span className="text-base font-black text-white font-mono mt-0.5">
                  {formatBRL(camozziTotals.totalMetaDB)}
                </span>
              </div>
              <div className="flex flex-col bg-gray-900/60 p-2.5 rounded-lg border border-gray-800">
                <span className="text-[10px] text-gray-400 uppercase font-bold">Valor Total Atingido</span>
                <span className="text-base font-black text-emerald-400 font-mono mt-0.5">
                  {formatBRL(camozziTotals.totalRealizadoDB)}
                </span>
              </div>
              <div className="flex flex-col bg-gray-900/60 p-2.5 rounded-lg border border-gray-800">
                <span className="text-[10px] text-gray-400 uppercase font-bold">% Atingimento Global</span>
                <span
                  className={`text-base font-black font-mono mt-0.5 ${
                    camozziTotals.totalPercDB >= 100
                      ? 'text-emerald-400'
                      : camozziTotals.totalPercDB >= 75
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {camozziTotals.totalPercDB.toFixed(2)}%
                </span>
              </div>
              <div className="flex flex-col bg-gray-900/60 p-2.5 rounded-lg border border-gray-800">
                <span className="text-[10px] text-gray-400 uppercase font-bold">
                  {camozziTotals.saldoDB >= 0 ? 'Excedente da Meta' : 'Saldo Restante'}
                </span>
                <span className="text-base font-black text-blue-400 font-mono mt-0.5">
                  {formatBRL(Math.abs(camozziTotals.saldoDB))}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Historico_Trimestral', quarterlyHistory)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Histórico Trimestral"
            data={quarterlyHistory}
            setData={setQuarterlyHistory}
            onSave={handleSaveClick}
          />
        </div>

        <div>
          <div className="flex justify-end mb-1">
            <button
              onClick={() => exportTableToCSV('Gestao_Top20', flattenedTop20)}
              className="text-[10px] text-gray-400 hover:text-white underline"
            >
              Exportar esta planilha em CSV
            </button>
          </div>
          <DataGrid
            title="Planilha: Gestão Top 20 (Base Completa de Clientes)"
            data={flattenedTop20}
            setData={setFlattenedTop20}
            onSave={handleSaveClick}
          />
        </div>
      </div>
    </div>
  );
};
