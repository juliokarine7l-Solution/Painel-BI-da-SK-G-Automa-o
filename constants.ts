import { MonthlyGoal, TopClient } from './types';
import { initialGestaoTop20, initialMetasMensais, initialSalespeopleConfig } from './src/data';

export const MONTHS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export const YEARS = ['2026', '2027', '2028', '2029', '2030'];
export const HISTORICAL_YEARS = [2021, 2022, 2023, 2024, 2025];

export const INDIVIDUAL_METAS: Record<string, Record<string, number>> = {
  syllas: { Jan: 118500, Fev: 138000, Mar: 100000, Abr: 98000, Mai: 94000, Jun: 89000, Jul: 103000, Ago: 116000, Set: 128000, Out: 136000, Nov: 144000, Dez: 125000 },
  v1: { Jan: 24000, Fev: 28000, Mar: 42000, Abr: 43000, Mai: 44000, Jun: 44000, Jul: 42000, Ago: 40000, Set: 39000, Out: 38000, Nov: 37000, Dez: 44000 },
  v2: { Jan: 0, Fev: 20000, Mar: 20000, Abr: 21000, Mai: 21000, Jun: 20000, Jul: 42000, Ago: 40000, Set: 39000, Out: 38000, Nov: 37000, Dez: 41000 },
  skg: { Jan: 0, Fev: 0, Mar: 0, Abr: 0, Mai: 0, Jun: 0, Jul: 0, Ago: 0, Set: 0, Out: 0, Nov: 0, Dez: 0 },
};

export const TARGET_GOALS: MonthlyGoal[] = initialMetasMensais.map((m) => ({
  month: m.month,
  syllas: INDIVIDUAL_METAS.syllas[m.month] || 0,
  v1: INDIVIDUAL_METAS.v1[m.month] || 0,
  v2: INDIVIDUAL_METAS.v2[m.month] || 0,
  skg: INDIVIDUAL_METAS.skg[m.month] || 0,
  total: m.meta,
}));

export const SELLERS = initialSalespeopleConfig.map((s) => ({
  id: s.id,
  label: s.label,
  meta: s.meta,
  color: s.color,
}));

export const HISTORICAL_TOP_CLIENTS: TopClient[] = initialGestaoTop20.clientes.map((c) => ({
  id: String(c.id),
  name: c.nome,
  history: {
    ...c.history,
    aggregate:
      (Number(c.history['2022']) || 0) +
      (Number(c.history['2023']) || 0) +
      (Number(c.history['2024']) || 0) +
      (Number(c.history['2025']) || 0),
  },
}));
