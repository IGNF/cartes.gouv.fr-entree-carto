import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import Map from 'ol/Map.js';
import View from 'ol/View.js';

vi.mock('@/stores/dataStore', () => ({ useDataStore: () => ({}) }));
vi.mock('@/stores/mapStore', () => ({ useMapStore: () => ({}) }));
vi.mock('@/composables/controls', () => ({ useControlsOptions: () => ({ catalog: {} }) }));
vi.mock('vue-logger-plugin', () => ({ useLogger: () => ({ info: vi.fn() }) }));
vi.mock('geopf-extensions-openlayers', async () => {
  const { default: Control } = await import('ol/control/Control.js');
  const { default: CatalogExtentFilter } = await import(
    'geopf-extensions-openlayers/src/packages/Controls/CatalogExtentFilter/CatalogExtentFilter.js'
  );

  class Catalog extends Control {
    constructor() {
      const element = document.createElement('div');
      element.innerHTML = '<button id="GPshowCatalogPicto-test"></button><div></div>';
      super({ element });
      this.content = element.lastElementChild;
      this.options = {};
      this.layersList = {};
      this.configData = { layers: this.layersList };
    }

    getContentContainer() {
      return this.content;
    }
  }

  return { Catalog, CatalogExtentFilter };
});

import CatalogManager from '@/components/carte/control/CatalogManager.vue';
import { CatalogExtentFilter } from 'geopf-extensions-openlayers';

let wrapper;
let map;

afterEach(() => {
  wrapper?.unmount();
  map?.getControls().clear();
  map?.dispose();
});

describe('features/catalogManager', () => {
  it('Catalogue - filtre par zone - partage la carte native après ajout et réajout', async () => {
    map = new Map({ controls: [], view: new View({ center: [0, 0], zoom: 2 }) });
    const ready = vi.fn();
    const addControl = map.addControl.bind(map);
    vi.spyOn(map, 'addControl').mockImplementation(control => {
      if (control instanceof CatalogExtentFilter) {
        control.on('catalog:extentfilter:ready', ready);
      }
      addControl(control);
    });

    wrapper = mount(CatalogManager, {
      props: { mapId: 'map', visibility: true },
      global: { provide: { map, emitter: { addEventListener: vi.fn() } } }
    });

    const [catalog, filter] = map.getControls().getArray();
    expect(catalog.getMap()).toBe(map);
    expect(filter.getMap()).toBe(map);
    expect(ready).toHaveBeenCalledTimes(1);

    await wrapper.setProps({ visibility: false });
    expect(map.getControls().getLength()).toBe(0);

    await wrapper.setProps({ visibility: true });
    expect(catalog.getMap()).toBe(map);
    expect(filter.getMap()).toBe(map);
    expect(ready).toHaveBeenCalledTimes(2);
  });
});
