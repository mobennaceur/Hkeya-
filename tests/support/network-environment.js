/**
 * Environnement d'Expo, avec les accès réseau de Node mis de côté avant qu'Expo ne les remplace par des simulations.
 * Réservé aux tests qui parlent à un vrai serveur local.
 */
const { TestEnvironment } = require('jest-expo/src/preset/nativeEnvironment');

class NetworkEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    this.global.nodeNetwork = { fetch, Response };
  }
}

module.exports = NetworkEnvironment;
