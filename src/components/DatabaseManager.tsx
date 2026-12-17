import React, { useRef, useMemo } from 'react';
import { DataGrid } from './DataGrid';
import { 
  checkDataIntegrity, 
  exportCompleteDatabaseToJSON, 
  exportTableToCSV, 
  formatBRL 
} from '../utils/biMeasures';

export const DatabaseManager = ({ 
    vendedoresConfig, setVendedoresConfig,
    metas, setMetas, 
    vendedorData, setVendedorData,
    custos, setCustos,
    quarterlyHistory, setQuarterlyHistory,
    gestaoTop20, setGestaoTop20,
    handleSave
}: any) => {

    const fileInputRef = useRef<HTMLInputElement>(null);

    const integrityReport = useMemo(() => {
        return checkDataIntegrity(metas, vendedorData, custos, gestaoTop20);
    }, [metas, vendedorData, custos, gestaoTop20]);

    const flattenedTop20 = (gestaoTop20?.clientes || []).map((c: any) => ({
        id: c.id,
        nome: c.nome,
        cidade: c.cidade,
        cluster: c.cluster,
        relevancia: c.relevancia,
        'Histórico 2022': c.history?.['2022'] || c.history?.[2022] || 0,
        'Histórico 2023': c.history?.['2023'] || c.history?.[2023] || 0,
        'Histórico 2024': c.history?.['2024'] || c.history?.[2024] || 0,
        'Histórico 2025': c.history?.['2025'] || c.history?.[2025] || 0,
        projection2026: c.projection2026 || 0,
        projection2027: c.projection2027 || 0,
        projection2028: c.projection2028 || 0,
        x: c.x || 0,
        y: c.y || 0
    }));

    const setFlattenedTop20 = (newData: any[]) => {
        const unflattened = newData.map(c => ({
            id: c.id,
            nome: c.nome,
            cidade: c.cidade,
            cluster: c.cluster,
            history: {
               "2022": Number(c['Histórico 2022']) || 0,
               "2023": Number(c['Histórico 2023']) || 0,
               "2024": Number(c['Histórico 2024']) || 0,
               "2025": Number(c['Histórico 2025']) || 0
            },
            relevancia: c.relevancia,
            projection2026: Number(c.projection2026) || 0,
            projection2027: Number(c.projection2027) || 0,
            projection2028: Number(c.projection2028) || 0,
            x: c.x,
            y: c.y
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
    };

    const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const parsed = JSON.parse(event.target?.result as string);
                if (parsed.metas) setMetas(parsed.metas);
                if (parsed.vendedorData) setVendedorData(parsed.vendedorData);
                if (parsed.vendedoresConfig) setVendedoresConfig(parsed.vendedoresConfig);
                if (parsed.custos) setCustos(parsed.custos);
                if (parsed.quarterlyHistory) setQuarterlyHistory(parsed.quarterlyHistory);
                if (parsed.gestaoTop20) setGestaoTop20(parsed.gestaoTop20);

                localStorage.setItem('skg-metas', JSON.stringify(parsed.metas || metas));
                localStorage.setItem('skg-vendedores', JSON.stringify(parsed.vendedorData || vendedorData));
                localStorage.setItem('skg-vendedores-config', JSON.stringify(parsed.vendedoresConfig || vendedoresConfig));
                localStorage.setItem('skg-custos', JSON.stringify(parsed.custos || custos));
                localStorage.setItem('skg-quarterly', JSON.stringify(parsed.quarterlyHistory || quarterlyHistory));
                localStorage.setItem('skg-gestao-top20', JSON.stringify(parsed.gestaoTop20 || gestaoTop20));
                localStorage.setItem('skg-last-update', new Date().toISOString());

                alert('Backup restaurado e sincronizado com sucesso no ambiente!');
            } catch (err) {
                alert('Erro ao importar arquivo JSON: ' + (err as Error).message);
            }
        };
        reader.readAsText(file);
        // Reset file input
        e.target.value = '';
    };

    return (
        <div className="space-y-8 animate-fade-in pb-16">
            {/* Header & Title */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-gray-800 pb-4 gap-4">
                <div>
                    <h2 className="text-2xl font-black italic flex items-center gap-2 text-white">
                        🗄️ GERENCIADOR DE BANCO DE DADOS (PLANILHAS NATIVAS)
                    </h2>
                    <p className="text-gray-400 text-xs mt-1">
                        Camada de dados estruturada no padrão Power BI. Todas as alterações recalculam instantaneamente as medidas do dashboard.
                    </p>
                </div>
                {/* Global Database Export/Import Actions */}
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={handleExportAllJSON}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow flex items-center gap-1.5"
                    >
                        <span>⬇️ Backup JSON</span>
                    </button>
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl text-xs font-bold transition-all border border-gray-700 shadow flex items-center gap-1.5"
                    >
                        <span>⬆️ Restaurar JSON</span>
                    </button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImportJSON}
                        accept=".json"
                        className="hidden"
                    />
                    <button
                        onClick={handleSave}
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow shadow-emerald-900/40"
                    >
                        💾 Salvar Lançamentos
                    </button>
                </div>
            </div>

            {/* Data Integrity & Audit Card */}
            <div className="bg-gradient-to-r from-gray-900 via-gray-950 to-gray-900 p-5 rounded-2xl border border-gray-800 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-gray-800 rounded-xl border border-gray-700">
                        <span className="text-2xl">🛡️</span>
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400 font-bold uppercase">Auditoria de Dados:</span>
                            <span
                                className="px-2 py-0.5 rounded text-[10px] font-black uppercase"
                                style={{
                                    backgroundColor: `${integrityReport.statusColor}20`,
                                    color: integrityReport.statusColor,
                                }}
                            >
                                {integrityReport.status} ({integrityReport.score}% Integridade)
                            </span>
                        </div>
                        <p className="text-xs text-gray-300 mt-1">
                            Última atualização registrada: <strong className="text-white">{integrityReport.lastUpdate}</strong>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-mono">
                    <div className="bg-gray-950 px-3 py-1.5 rounded-xl border border-gray-800 text-right">
                        <span className="text-[9px] text-gray-500 uppercase block">Vendedores 2026</span>
                        <strong className="text-white">{formatBRL(integrityReport.totalFaturamentoVendedores2026)}</strong>
                    </div>
                    <div className="bg-gray-950 px-3 py-1.5 rounded-xl border border-gray-800 text-right">
                        <span className="text-[9px] text-gray-500 uppercase block">Metas Mensais 2026</span>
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
                        onSave={handleSave} 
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
                        title="Planilha: Metas Mensais" 
                        data={metas} 
                        setData={setMetas} 
                        onSave={handleSave} 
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
                        onSave={handleSave} 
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
                        onSave={handleSave} 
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
                           {custos.map((row: any, i: number) => {
                              const meta = Number(row.metaCamozzi) || 0;
                              const realizado = Number(row.Camozzi) || 0;
                              let atingimento = "0.00%";
                              let atingimentoClass = "text-amber-500";
                              if (meta > 0) {
                                  const perc = (realizado / meta) * 100;
                                  atingimento = perc.toFixed(2) + "%";
                                  if (realizado === 0 && (row.mes !== 'Jan' && row.mes !== 'Fev' && row.mes !== 'Mar' && row.mes !== 'Abr' && row.mes !== 'Mai')) {
                                      atingimento = "0.00%";
                                      atingimentoClass = "text-amber-500";
                                  } else {
                                      atingimentoClass = perc < 50 ? 'text-red-500' : 'text-amber-500';
                                  }
                              }
                              return (
                                 <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/50">
                                    <td className="px-4 py-3 font-medium text-white">{row.mes}</td>
                                    <td className="px-4 py-3">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(meta)}</td>
                                    <td className="px-4 py-3 text-white">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(realizado)}</td>
                                    <td className={`px-4 py-3 font-black ${atingimentoClass}`}>{atingimento}</td>
                                 </tr>
                              );
                           })}
                        </tbody>
                     </table>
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
                        onSave={handleSave} 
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
                        onSave={handleSave} 
                    />
                </div>
            </div>
        </div>
    );
};
