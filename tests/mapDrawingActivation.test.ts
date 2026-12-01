import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('ativação das ferramentas de desenho no mapa', () => {
  const source = readFileSync(resolve(process.cwd(), 'src/features/map/OperationalMap.tsx'), 'utf8');

  it('invalida a consulta oficial sem recursão ao ativar uma ferramenta', () => {
    expect(source).toMatch(/const invalidateOfficialInfo=useCallback\(\(\)=>\{officialQuerySequence\.current\+\+;setOfficialInfo\(null\);\},\[\]\);/);
    expect(source).not.toMatch(/const invalidateOfficialInfo=useCallback\(\(\)=>\{invalidateOfficialInfo\(\);\}/);
  });

  it('retorna ao satélite para ferramentas 2D e mantém o polígono no globo', () => {
    expect(source).toContain("const returningFromGlobe=next!=='pan'&&next!=='polygon'&&mapMode==='3d';");
    expect(source).toContain("if(returningFromGlobe)setMapMode('satellite');");
    expect(source).toContain('map.invalidateSize({animate:false})');
  });
});
