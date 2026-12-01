import { describe, expect, it } from 'vitest';
import { mapRecommendationUF } from '../src/features/map/mapRecommendationUF';

describe('UF das camadas recomendadas', () => {
  it('troca a UF do atalho pela UF confirmada do polígono importado', () => {
    expect(mapRecommendationUF('PR', 'BA', 'confirmed')).toBe('BA');
  });

  it('mantém a UF de entrada enquanto a localização não foi confirmada', () => {
    expect(mapRecommendationUF('PR', 'BA', 'checking')).toBe('PR');
  });

  it('usa a UF do projeto quando não há UF de entrada', () => {
    expect(mapRecommendationUF(undefined, 'BA', 'idle')).toBe('BA');
  });
});
