export interface MultiSelectGroup {
  readonly id: string;
  readonly label: string;
  readonly options: readonly string[];
}

export const PRODUCT_CATEGORIES = [
  'ZAPATOS',
  'SUDADERAS',
  'CAMISETAS',
  'HOODIES',
  'GORRAS',
  'CHAQUETAS',
  'PANTALONES',
  'SHORTS',
  'CONJUNTOS',
  'ACCESORIOS'
] as const;

export const SIZE_GROUPS: readonly MultiSelectGroup[] = [
  {
    id: 'ROPA',
    label: 'Ropa',
    options: ['XS', 'S', 'M', 'L', 'XL', 'XXL']
  },
  {
    id: 'CALZADO',
    label: 'Calzado EUR',
    options: ['35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45']
  },
  {
    id: 'PANTALON',
    label: 'Pantalón',
    options: ['28', '30', '32', '34', '36', '38']
  },
  {
    id: 'UNICA',
    label: 'Única',
    options: ['ÚNICA']
  }
];

export const ALL_SIZE_OPTIONS: readonly string[] = SIZE_GROUPS.flatMap((g) => [...g.options]);
