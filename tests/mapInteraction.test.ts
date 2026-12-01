import { describe, expect, it } from 'vitest';
import { isEditableFeatureHitTarget } from '../src/features/map/mapInteraction';

describe('cliques em camadas do mapa', () => {
  it('deixa o clique atravessar a camada vetorial vazia para consultar o mapa oficial', () => {
    const target = { closest: () => null } as unknown as Element;
    expect(isEditableFeatureHitTarget(target)).toBe(false);
  });

  it('mantém o clique de seleção em uma feição editável', () => {
    const target = { closest: () => ({}) } as unknown as Element;
    expect(isEditableFeatureHitTarget(target)).toBe(true);
  });
});
