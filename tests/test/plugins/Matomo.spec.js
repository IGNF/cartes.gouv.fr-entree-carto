import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/router', () => ({
  default: {
    isReady: () => Promise.resolve(),
    afterEach: vi.fn(),
  }
}));

import { createMatomo, MATOMO_CATEGORIES } from '@/plugins/Matomo';

const OPTIONS = {
  host: 'https://matomo.example.com',
  siteId: '11',
  environment: 'production',
  enabled: true,
};

const clearOptOutCookie = () => {
  document.cookie = 'mtm_consent_removed=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
};

beforeEach(() => {
  delete window._paq;
  clearOptOutCookie();
});

afterEach(() => {
  delete window._paq;
  clearOptOutCookie();
  vi.restoreAllMocks();
});

const trackedEvents = () => (window._paq || []).filter((cmd) => cmd[0] === 'trackEvent');

describe('plugins/Matomo', () => {
  it('U-MT-01 - collecte active en production : file _paq créée de façon synchrone', () => {
    const matomo = createMatomo(OPTIONS);
    expect(matomo.isActive()).toBe(true);
    expect(window._paq).toContainEqual(['setSiteId', '11']);
    expect(window._paq).toContainEqual(['alwaysUseSendBeacon']);
  });

  it('U-MT-02 - trackEvent avant initialisation : événement mis en file', () => {
    const matomo = createMatomo(OPTIONS);
    matomo.trackEvent(MATOMO_CATEGORIES.LAYERS, 'ajout-catalogue', 'PLAN.IGN$GEOPORTAIL:OGC:WMTS');
    expect(trackedEvents()).toEqual([
      ['trackEvent', '[Explorer]Couches', 'ajout-catalogue', 'PLAN.IGN$GEOPORTAIL:OGC:WMTS']
    ]);
  });

  it('U-MT-03 - trackEvent : valeur et dimensions transmises', () => {
    const matomo = createMatomo(OPTIONS);
    matomo.trackEvent('Catalogue', 'chargement', undefined, 420);
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y', undefined, { dimension1: 'Thème' });
    expect(trackedEvents()).toEqual([
      ['trackEvent', 'Catalogue', 'chargement', undefined, 420],
      ['trackEvent', '[Explorer]Couches', 'ajout-catalogue', 'X$Y', undefined, { dimension1: 'Thème' }],
    ]);
  });

  it('U-MT-04 - désactivée par VITE_MATOMO_ENABLED=false : aucun _paq, aucun envoi', () => {
    const matomo = createMatomo({ ...OPTIONS, enabled: false });
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y');
    expect(matomo.isActive()).toBe(false);
    expect(window._paq).toBeUndefined();
  });

  it('U-MT-05 - désactivée hors production', () => {
    const matomo = createMatomo({ ...OPTIONS, environment: 'development' });
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y');
    expect(matomo.isActive()).toBe(false);
    expect(window._paq).toBeUndefined();
  });

  it('U-MT-06 - désactivée par le cookie d\'opt-out', () => {
    document.cookie = 'mtm_consent_removed=1; path=/';
    const matomo = createMatomo(OPTIONS);
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y');
    expect(matomo.isActive()).toBe(false);
    expect(window._paq).toBeUndefined();
  });

  it('U-MT-07 - mode debug hors production : trace console sans envoi', () => {
    const spy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const matomo = createMatomo({ ...OPTIONS, environment: 'development', debug: true });
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y');
    expect(spy).toHaveBeenCalledWith('[matomo] trackEvent', expect.objectContaining({
      category: '[Explorer]Couches', action: 'ajout-catalogue', name: 'X$Y'
    }));
    expect(window._paq).toBeUndefined();
  });

  it('U-MT-08 - mode debug ignoré en production', () => {
    const spy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    const matomo = createMatomo({ ...OPTIONS, debug: true });
    matomo.trackEvent('[Explorer]Couches', 'ajout-catalogue', 'X$Y');
    expect(spy).not.toHaveBeenCalled();
    expect(trackedEvents()).toHaveLength(1);
  });
});
