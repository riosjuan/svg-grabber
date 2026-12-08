import { afterEach, describe, expect, it } from 'vitest';
import { inlineLocalReferences } from './references';

afterEach(() => {
  document.body.innerHTML = '';
});

const SPRITE = `
  <svg style="display:none">
    <defs><linearGradient id="grad"><stop offset="0"/></linearGradient></defs>
    <symbol id="star" viewBox="0 0 24 24"><path fill="url(#grad)" d="M0 0h24v24z"/></symbol>
  </svg>`;

const cloneIcon = (markup) => {
  document.body.innerHTML = SPRITE + markup;
  return document.querySelectorAll('svg')[1].cloneNode(true);
};

describe('inlineLocalReferences', () => {
  it('copies <use> targets and their nested url() references into <defs>', () => {
    const clone = cloneIcon('<svg><use href="#star"/></svg>');
    expect(inlineLocalReferences(clone, document)).toBe(true);
    expect(clone.querySelector('defs > symbol#star')).not.toBeNull();
    expect(clone.querySelector('defs > linearGradient#grad')).not.toBeNull();
  });

  it('supports xlink:href', () => {
    const clone = cloneIcon('<svg><use xlink:href="#star"/></svg>');
    expect(inlineLocalReferences(clone, document)).toBe(true);
    expect(clone.querySelector('symbol#star')).not.toBeNull();
  });

  it('rejects <use> that points to an external file', () => {
    const clone = cloneIcon('<svg><use href="/sprite.svg#star"/></svg>');
    expect(inlineLocalReferences(clone, document)).toBe(false);
  });

  it('rejects <use> whose target does not exist', () => {
    const clone = cloneIcon('<svg><use href="#missing"/></svg>');
    expect(inlineLocalReferences(clone, document)).toBe(false);
  });

  it('tolerates missing url() references', () => {
    const clone = cloneIcon('<svg><rect filter="url(#missing)"/></svg>');
    expect(inlineLocalReferences(clone, document)).toBe(true);
  });
});
