import { describe, expect, it } from 'vitest';
import { makeExperiment } from '../test/fixtures';
import { getControlState, pickRandom } from './selection';

const one = makeExperiment({ id: '001', slug: 'one' });
const two = makeExperiment({ id: '002', slug: 'two', capabilities: { intro: true, audio: false } });
const three = makeExperiment({
  id: '003',
  slug: 'three',
  capabilities: { intro: false, audio: true },
});
const lab = makeExperiment({ id: '004', slug: 'lab-piece', status: 'lab' });

describe('pickRandom', () => {
  it('returns undefined when nothing is available', () => {
    expect(pickRandom<typeof one>([], 'one')).toBeUndefined();
  });

  it('returns the only experiment even if it was seen last', () => {
    expect(pickRandom([one], 'one')).toBe(one);
  });

  it('never repeats the last one seen when others exist', () => {
    for (const roll of [0, 0.34, 0.5, 0.67, 0.999]) {
      expect(pickRandom([one, two, three], 'two', () => roll)).not.toBe(two);
    }
  });

  it('maps the random roll across the remaining candidates', () => {
    expect(pickRandom([one, two, three], 'two', () => 0)).toBe(one);
    expect(pickRandom([one, two, three], 'two', () => 0.999)).toBe(three);
    expect(pickRandom([one, two, three], undefined, () => 0.5)).toBe(two);
  });
});

describe('getControlState', () => {
  const published = [one, two, three];

  it('stops Previous and Next at the ends of the catalogue', () => {
    expect(getControlState(published, one)).toMatchObject({ previous: undefined, next: two });
    expect(getControlState(published, two)).toMatchObject({ previous: one, next: three });
    expect(getControlState(published, three)).toMatchObject({ previous: two, next: undefined });
  });

  it('stops Previous and Next, and hides Shuffle, when only one experiment is published', () => {
    expect(getControlState([one], one)).toMatchObject({
      previous: undefined,
      next: undefined,
      shufflePool: [],
    });
  });

  it('shuffles only into other published experiments', () => {
    expect(getControlState(published, two).shufflePool).toEqual([one, three]);
  });

  it('keeps a laboratory piece out of the published loop, and lets it shuffle into that loop', () => {
    expect(getControlState(published, lab)).toMatchObject({
      previous: undefined,
      next: undefined,
      shufflePool: published,
    });
  });

  it('steps Previous and Next through the full catalogue by number, laboratory included', () => {
    const sequence = [lab, one, two, three];
    expect(getControlState(published, lab, sequence)).toMatchObject({
      previous: undefined,
      next: one,
    });
    expect(getControlState(published, three, sequence)).toMatchObject({
      previous: two,
      next: undefined,
    });
    expect(getControlState(published, one, sequence)).toMatchObject({
      previous: lab,
      next: two,
    });
    expect(getControlState(published, lab, sequence).shufflePool).toEqual(published);
  });

  it('offers Replay and Sound only when the experiment has them', () => {
    expect(getControlState(published, one)).toMatchObject({ replay: false, sound: false });
    expect(getControlState(published, two)).toMatchObject({ replay: true, sound: false });
    expect(getControlState(published, three)).toMatchObject({ replay: false, sound: true });
  });
});
