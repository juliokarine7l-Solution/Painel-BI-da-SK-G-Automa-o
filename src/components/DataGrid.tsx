import React, { useState } from 'react';
import { formatBRL, parseMoney } from '../utils/biMeasures';

const TEXT_COLUMNS = new Set([
  'id',
  'nome',
  'month',
  'mes',
  'trimestre',
  'cidade',
  'cluster',
  'relevancia',
  'ano',
  'color',
  'label',
]);

interface DataGridProps {
  data: any[];
  setData: (data: any[]) => void;
  title: string;
  onSave?: () => void;
  readOnlyColumns?: string[];
}

export const DataGrid: React.FC<DataGridProps> = ({
  data,
  setData,
  title,
  onSave,
  readOnlyColumns = [],
}) => {
  const [newColumnName, setNewColumnName] = useState('');
  const [editingCell, setEditingCell] = useState<{ row: number; col: string; text: string } | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  if (!data || data.length === 0) {
    return (
      <div className="bg-gray-900 p-4 rounded-xl border border-gray-800 text-xs text-gray-400">
        {title}: Sem dados disponíveis.
      </div>
    );
  }

  const columns: string[] = Array.from(
    new Set<string>(data.flatMap((d: Record<string, unknown>) => Object.keys(d)))
  );
  const isNumericCol = (col: string) => !TEXT_COLUMNS.has(col);

  const handleFocus = (rowIndex: number, col: string, currentVal: any) => {
    if (readOnlyColumns.includes(col)) return;
    if (isNumericCol(col)) {
      const num = parseMoney(currentVal);
      const rawText = num === 0 ? '0' : String(num).replace('.', ',');
      setEditingCell({ row: rowIndex, col, text: rawText });
    } else {
      setEditingCell({ row: rowIndex, col, text: currentVal !== undefined ? String(currentVal) : '' });
    }
  };

  const handleCellChange = (rowIndex: number, col: string, value: string) => {
    const newData = [...data];

    if (isNumericCol(col)) {
      // Permitir digitação fluida de números pt-BR (dígitos, vírgula, ponto, sinal negativo)
      const sanitized = value.replace(/[^\d.,-]/g, '');
      setEditingCell({ row: rowIndex, col, text: sanitized });

      if (sanitized !== value) {
        setValidationError(`Coluna "${col}" aceita apenas valores numéricos.`);
      } else {
        setValidationError(null);
      }

      const parsed = sanitized === '' || sanitized === '-' ? 0 : parseMoney(sanitized);
      if (parsed < 0 && (col === 'meta' || col === 'r2026' || col === 'Camozzi' || col === 'metaCamozzi')) {
        setValidationError(`Atenção: valor negativo inserido em "${col}".`);
      }

      newData[rowIndex] = { ...newData[rowIndex], [col]: parsed };
      setData(newData);
    } else {
      setEditingCell({ row: rowIndex, col, text: value });
      if ((col === 'nome' || col === 'month' || col === 'mes') && !value.trim()) {
        setValidationError(`O campo identificador "${col}" não deve ficar vazio.`);
      } else {
        setValidationError(null);
      }
      newData[rowIndex] = {
        ...newData[rowIndex],
        [col]: col === 'ano' || col === 'id' ? (isNaN(Number(value)) ? value : Number(value)) : value,
      };
      setData(newData);
    }
  };

  const handleBlur = () => {
    setEditingCell(null);
  };

  const getCellDisplayValue = (rowIndex: number, col: string, val: any): string => {
    if (editingCell && editingCell.row === rowIndex && editingCell.col === col) {
      return editingCell.text;
    }
    if (isNumericCol(col)) {
      return formatBRL(parseMoney(val));
    }
    return val !== undefined && val !== null ? String(val) : '';
  };

  const handleAddRow = () => {
    const newRow = columns.reduce((acc: any, col) => {
      acc[col] = isNumericCol(col) ? 0 : '';
      return acc;
    }, {});
    setData([...data, newRow]);
  };

  const handleDeleteRow = (rowIndex: number) => {
    setData(data.filter((_, i) => i !== rowIndex));
  };

  const handleAddColumn = () => {
    const trimmed = newColumnName.trim();
    if (!trimmed) return;
    if (columns.includes(trimmed)) {
      setValidationError(`A coluna "${trimmed}" já existe nesta planilha.`);
      return;
    }
    const newData = data.map((d) => ({ ...d, [trimmed]: 0 }));
    setData(newData);
    setNewColumnName('');
    setValidationError(null);
  };

  const handleDeleteColumn = (colToRemove: string) => {
    const newData = data.map((d) => {
      const newD = { ...d };
      delete newD[colToRemove];
      return newD;
    });
    setData(newData);
  };

  const handleTriggerSave = () => {
    if (onSave) {
      onSave();
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    }
  };

  return (
    <div className="bg-[#111722] p-5 rounded-xl overflow-hidden mb-6 border border-slate-800/90">
      <div className="flex flex-wrap justify-between items-center mb-3 gap-2">
        <div>
          <h3 className="text-white font-bold text-base">{title}</h3>
          <p className="text-[11px] text-slate-400">
            Clique em qualquer célula para editar valores (formatação R$ aplicada automaticamente ao sair do campo).
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Nova Coluna"
            value={newColumnName}
            onChange={(e) => setNewColumnName(e.target.value)}
            className="bg-[#0b0f17] text-xs px-2.5 py-1.5 border border-slate-700 rounded-lg text-white outline-none focus:border-blue-500"
          />
          <button
            onClick={handleAddColumn}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap"
          >
            + Coluna
          </button>
        </div>
      </div>

      {validationError && (
        <div className="mb-3 px-3 py-2 bg-amber-950/40 border border-amber-700/60 text-amber-300 text-xs rounded-lg flex items-center justify-between">
          <span>⚠️ {validationError}</span>
          <button onClick={() => setValidationError(null)} className="text-amber-400 hover:text-white font-bold ml-4">
            ×
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-300">
          <thead className="bg-gray-950 text-gray-400 text-xs uppercase">
            <tr>
              {columns.map((col) => (
                <th key={col} className="px-4 py-3 group relative whitespace-nowrap">
                  {col}
                  <button
                    onClick={() => handleDeleteColumn(col)}
                    className="ml-2 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Excluir Coluna"
                  >
                    ×
                  </button>
                </th>
              ))}
              <th className="px-4 py-3 text-center">Ações</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b border-gray-800 hover:bg-gray-800/30">
                {columns.map((col) => {
                  const isEditingThis = editingCell?.row === rowIndex && editingCell?.col === col;
                  const isReadOnly = readOnlyColumns.includes(col);
                  return (
                    <td key={col} className="px-2 py-2">
                      <input
                        type="text"
                        readOnly={isReadOnly}
                        value={getCellDisplayValue(rowIndex, col, row[col])}
                        onFocus={() => handleFocus(rowIndex, col, row[col])}
                        onChange={(e) => handleCellChange(rowIndex, col, e.target.value)}
                        onBlur={handleBlur}
                        className={`bg-gray-950 border rounded px-2.5 py-1.5 w-full text-xs sm:text-sm outline-none transition-colors ${
                          isNumericCol(col) ? 'font-mono text-right' : 'font-sans'
                        } ${
                          isReadOnly
                            ? 'border-gray-800/60 text-gray-500 cursor-not-allowed'
                            : isEditingThis
                            ? 'border-blue-500 ring-1 ring-blue-500 text-white bg-gray-900'
                            : 'border-gray-700 text-gray-200 hover:border-gray-600'
                        }`}
                      />
                    </td>
                  );
                })}
                <td className="px-2 py-2 text-center">
                  <button
                    onClick={() => handleDeleteRow(rowIndex)}
                    className="text-red-500 hover:text-red-400 text-xs font-bold px-2 py-1"
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <button
            onClick={handleAddRow}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded text-xs font-bold transition-all active:scale-95 shadow"
          >
            + Adicionar Linha
          </button>
          {onSave && (
            <button
              onClick={handleTriggerSave}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 shadow shadow-green-900/50"
              title="Salvar e sincronizar todas as planilhas"
            >
              {justSaved ? '✅ Dados Sincronizados!' : '💾 Salvar Lançamentos'}
            </button>
          )}
        </div>
        <span className="text-[10px] text-gray-500 font-mono">
          {data.length} registros ativos
        </span>
      </div>
    </div>
  );
};
