import { inject } from 'vue';

import router from '@/router';

const matomoSymbol = Symbol('vue-matomo-plugin');

const MATOMO_OPTOUT_COOKIE = 'mtm_consent_removed';

/**
 * Catégories d'événements Matomo
 * (nomenclature : catégorie / action / nom)
 *
 * Le site Matomo est partagé par plusieurs applications de cartes.gouv.fr :
 * les catégories sont préfixées par "[Explorer]" (même convention que les titres
 * de page) pour identifier les événements de l'entrée carto sans segment.
 * @see docs/statistiques-matomo.md
 */
export const MATOMO_CATEGORIES = Object.freeze({
  LAYERS: '[Explorer]Couches',
  TOOLS: '[Explorer]Outils' // Exemple : suivi des interactions avec les outils de la carte
});

/**
 * Plugin Matomo pour Vue
 *
 * Fournit l'intégration de Matomo pour le suivi des pages
 * et des événements dans une application Vue.js.
 *
 * La collecte est active uniquement si :
 * - l'option `enabled` n'est pas à false (cf. VITE_MATOMO_ENABLED),
 * - l'environnement est 'production',
 * - l'utilisateur n'a pas refusé le suivi (cookie d'opt-out).
 *
 * Sinon, aucun script n'est chargé et aucune requête n'est émise.
 *
 * @example
 * // Création et utilisation du plugin Matomo dans une application Vue
 * const matomo = createMatomo({
 *   host: 'https://matomo.example.com',
 *   siteId: '1',
 *   environment: 'production',
 *   enabled: true
 * });
 * app.use(matomo);
 *
 * @returns {PluginMatomo} instance du plugin Matomo
 */
export class PluginMatomo {

  /**
   * constructeur
   * @param {Object} options
   * @param {string} options.host URL du serveur Matomo
   * @param {string} options.siteId ID du site Matomo
   * @param {string} [options.environment] Environnement de l'application (ex: 'production')
   * @param {boolean} [options.enabled=true] Activation de la collecte
   * @param {boolean} [options.debug=false] Hors production, trace les événements en console sans les envoyer
  */
  constructor(options) {
    this.options = options || {};

    const isProduction = this.options.environment === 'production';
    this.debug = this.options.debug === true && !isProduction;
    this.active = this.options.enabled !== false
      && isProduction
      && !this.isAnalyticsOptedOut();

    if (!this.active) {
      return;
    }

    // file d'attente créée de façon synchrone :
    // les événements émis avant le chargement de matomo.js sont conservés
    window._paq = window._paq || [];
    window._paq.push(['setTrackerUrl', `${this.options.host}/matomo.php`]);
    window._paq.push(['setSiteId', this.options.siteId]);
    window._paq.push(['setDoNotTrack', true]);
    // envois non bloquants (y compris à la fermeture de l'onglet)
    window._paq.push(['alwaysUseSendBeacon']);

    router.isReady().then(() => this.initAnalytics())
    .then(() => {
      console.log('Analytics initialized successfully', this.options);
    })
    .catch((error) => {
      console.error('Analytics initialization failed', error);
    });
  }

  hasCookie(name, cookie = document.cookie) {
    return cookie.split(';').some((item) => item.trim().split('=')[0] === name);
  }
  isAnalyticsOptedOut({ cookie = document.cookie } = {}) {
    return this.hasCookie(MATOMO_OPTOUT_COOKIE, cookie);
  }

  /**
   * La collecte est-elle active ?
   * @returns {boolean}
   */
  isActive() {
    return this.active;
  }

  /**
   * Initialise l'analytics Matomo :
   * suivi des pages vues et chargement du script matomo.js
   */
  async initAnalytics() {
    if (!this.active) {
      return undefined;
    }

    // (basé sur @certible/use-matomo, car pas adapté au changement via setDocumentTitle)
    let previousUrl = window.location.href;
    const trackPageView = () => {
      const currentUrl = window.location.href;
      // on est dans une SPA: met à jour les urls
      window._paq.push(['setReferrerUrl', previousUrl]);
      window._paq.push(['setCustomUrl', currentUrl]);
      // préfixe le documentTitle avec [Explorer]
      window._paq.push(['setDocumentTitle', `[Explorer]${document.title}`]);
      window._paq.push(['deleteCustomVariables', 'page']);
      window._paq.push(['trackPageView']);
      previousUrl = currentUrl;
    };

    trackPageView();
    window._paq.push(['enableLinkTracking']);

    const script = document.createElement('script');
    script.async = true;
    script.src = `${this.options.host}/matomo.js`;
    document.head.appendChild(script);

    // trackPageView à chaque changement de route
    router.afterEach((to, from, failure) => {
      if (failure) return;

      trackPageView();
    });
  }

  /**
   * Track un evenement utilisateur
   *
   * @param {string} category catégorie (cf. MATOMO_CATEGORIES)
   * @param {string} action action
   * @param {string} [name] nom
   * @param {number} [value] valeur numérique
   * @param {Object} [dimensions] dimensions personnalisées (ex. { dimension1: 'base' })
   */
  trackEvent(category, action, name, value, dimensions) {
    if (this.debug) {
      console.debug('[matomo] trackEvent', { category, action, name, value, dimensions });
      return;
    }
    if (!this.active) {
      return;
    }

    const args = ['trackEvent', category, action, name, value, dimensions];
    // on retire les paramètres optionnels non renseignés en fin de liste
    while (args.length > 3 && args[args.length - 1] === undefined) {
      args.pop();
    }
    window._paq.push(args);
  }

  /**
   * Installation du plugin
   * @param {*} app
   */
  install(app) {
    app.provide(matomoSymbol, this);
    app.config.globalProperties.$matomo = this;
  }
}

/**
 * Créé une instance du plugin Matomo avec les options fournies.
 *
 * @param {*} options
 * @param {string} options.host URL du serveur Matomo
 * @param {string} options.siteId ID du site Matomo
 * @param {string} [options.environment] Environnement de l'application (ex: 'production')
 * @param {boolean} [options.enabled=true] Activation de la collecte
 * @param {boolean} [options.debug=false] Trace des événements en console (hors production)
 * @returns {PluginMatomo} instance du plugin Matomo
 *
 * @example
 * const matomo = createMatomo({
 *   host: 'https://matomo.example.com',
 *   siteId: '1',
 *   environment: 'production'
 * });
 * app.use(matomo);
 */
export function createMatomo(options) {
  return new PluginMatomo(options);
}

/**
 * Utilisation du plugin Matomo dans un composant Vue
 * pour suivre un événement utilisateur.
 *
 * @returns {PluginMatomo} instance du plugin Matomo
 *
 * @example
 * const matomo = useMatomo();
 * matomo?.trackEvent(MATOMO_CATEGORIES.LAYERS, 'ajout-catalogue', 'PLAN.IGN$GEOPORTAIL:OGC:WMTS');
 */
export function useMatomo() {
  const matomo = inject(matomoSymbol, undefined);
  return matomo;
}
