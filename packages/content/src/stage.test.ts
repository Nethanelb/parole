import { describe, expect, it } from 'vitest';
import { loadLanguage } from './load';
import { CLUSTER, computeStage, DOUBLE, INVERSE, italianStageKeys, untaughtKeys } from './stage';

const { curriculum } = loadLanguage('it');
const stage = (text: string) => computeStage({ text }, curriculum);

describe('italianStageKeys', () => {
  it('reads digraphs as one pattern', () => {
    expect(italianStageKeys('chiave')).toEqual(['chi', 'i', 'a', 'v', 'e']);
    expect(italianStageKeys('gnomo')).toEqual(['gn', 'o', 'm', 'o']);
    expect(italianStageKeys('foglia')).toEqual(['f', 'o', 'gli', 'i', 'a']);
    expect(italianStageKeys('pesce')).toEqual(['p', 'e', 'sce', 'e']);
  });

  it('marks doubles and clusters', () => {
    expect(italianStageKeys('palla')).toEqual(['p', 'a', 'l', DOUBLE, 'l', 'a']);
    expect(italianStageKeys('occhio')).toContain(DOUBLE);
    expect(italianStageKeys('acqua')).toEqual(['a', 'c', DOUBLE, 'qu', 'u', 'a']);
    expect(italianStageKeys('treno')).toEqual(['t', CLUSTER, 'r', 'e', 'n', 'o']);
  });

  it('tells clusters (TR, PL, ST) from sillabe inverse (AL, EN, AM)', () => {
    expect(italianStageKeys('libro')).toContain(CLUSTER);
    expect(italianStageKeys('stella')).toEqual(['s', CLUSTER, 't', 'e', 'l', DOUBLE, 'l', 'a']);
    expect(italianStageKeys('pesca')).toEqual(['p', 'e', 's', CLUSTER, 'ca', 'a']);
    expect(italianStageKeys('albero')).toEqual(['a', 'l', INVERSE, 'b', 'e', 'r', 'o']);
    expect(italianStageKeys('dente')).toEqual(['d', 'e', 'n', INVERSE, 't', 'e']);
    expect(italianStageKeys('unghia')).toEqual(['u', 'n', INVERSE, 'ghi', 'i', 'a']);
    expect(italianStageKeys('sempre')).toEqual(['s', 'e', 'm', INVERSE, 'p', CLUSTER, 'r', 'e']);
  });

  it('reads CI/GI before a vowel as its own pattern (ciao, valigia), not CI', () => {
    expect(italianStageKeys('ciao')).toEqual(['cia', 'i', 'a', 'o']);
    expect(italianStageKeys('valigia')).toEqual(['v', 'a', 'l', 'i', 'gia', 'i', 'a']);
    expect(italianStageKeys('cigno')[0]).toBe('ci');
    expect(italianStageKeys('sciarpa')[0]).toBe('sci');
  });

  it('ignores accents', () => {
    expect(italianStageKeys('papà')).toEqual(['p', 'a', 'p', 'a']);
  });
});

describe('computeStage', () => {
  it('chiave needs CH', () => expect(stage('chiave')).toBe('ch-gh'));
  it('gnomo needs GN', () => expect(stage('gnomo')).toBe('gn-gl-sc'));
  it('palla needs doubles', () => expect(stage('palla')).toBe('doubles'));
  it('ciao needs soft C', () => expect(stage('ciao')).toBe('c-g-soft'));
  it('quadro needs QU and a cluster: the later one wins', () => {
    expect(stage('quadro')).toBe('clusters');
  });

  it('uses the first stage that covers every letter', () => {
    expect(stage('ape')).toBe('m-p-l');
    expect(stage('mano')).toBe('s-t-n');
    expect(stage('cane')).toBe('c-g-hard');
    expect(stage('ghiro')).toBe('ch-gh');
    expect(stage('zio')).toBe('z-q');
    expect(stage('occhio')).toBe('doubles'); // CHI is earlier than doubles
    expect(stage('giochi')).toBe('ch-gh'); // GI is earlier than CHI
    expect(stage('pinguino')).toBe('clusters');
    expect(stage('aia')).toBe('vowels');
  });

  it('stages a sentence by its hardest word', () => {
    expect(stage('Il topo vede la luna')).toBe('r-d-f-v-b');
    expect(stage('L’aquila vola')).toBe('z-q');
    expect(stage('Ho una mela')).toBe('ch-gh'); // H
  });

  it('returns null for letters no stage teaches', () => {
    expect(stage('kiwi')).toBeNull();
    expect(untaughtKeys('kiwi', curriculum)).toEqual(['k', 'w']);
    expect(computeStage({ text: 'mano' }, [])).toBeNull();
  });
});
