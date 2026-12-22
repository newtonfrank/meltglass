import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
const skill = read('packages/core/skills/meltglass/SKILL.md');
const api = read('packages/core/skills/meltglass/references/api.md');
const llms = read('apps/playground/public/llms.txt');
const types = read('packages/core/src/types.ts');

/** Field names of an interface in types.ts. */
const fields = (name: string) => {
  const body = new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`).exec(types)![1]!;
  return [...body.matchAll(/^\s+(\w+)\??:/gm)].map(([, field]) => field!);
};
const exported = (path: string) => [...read(path).matchAll(/export (?:type )?\{([^}]*)\}/g)]
  .flatMap(([, names]) => names!.split(',').map((name) => name.trim()).filter(Boolean));

describe('docs for AI tools', () => {
  it('the skill has the frontmatter agents read', () => {
    expect(skill).toMatch(/^---\nname: meltglass\ndescription: .{80,1000}\n---\n/);
    expect(skill.split('\n').length).toBeLessThan(500);
  });

  for (const name of ['GlassOptics', 'SurfaceOptions', 'EngineOptions']) {
    it(`the skill's API file and llms.txt name every field of ${name}`, () => {
      for (const field of fields(name)) {
        expect(api, field).toContain(`\`${field}`);
        expect(llms, field).toContain(`\`${field}`);
      }
    });
  }

  it('they name every function and component the packages export', () => {
    const names = [...exported('packages/core/src/index.ts'), ...exported('packages/react/src/index.ts')]
      .filter((name) => /^[a-z]|^(LiquidGlass|Glass|Spring)/.test(name) && !/^(bezelHeight|refractOffset|roundedBox|smoothUnion|resolveOptics|cssGlass|presets|LiquidGlassContext|LiquidGlassProviderProps|GlassPanelProps|GlassOptics|GlassSurface)$/.test(name));
    for (const name of names) {
      expect(api, name).toContain(name);
      expect(llms, name).toContain(name);
    }
  });

  it('every preset in the code is described', () => {
    for (const preset of /PresetName = ([^;]+);/.exec(types)![1]!.match(/'(\w+)'/g)!) expect(skill).toContain(`\`${preset.slice(1, -1)}\``);
  });
});
