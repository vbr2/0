export const INITIALIZABLE_CONTRACT = 'InitializableContract';

export function assertInitializableContract(instance) {
  if (typeof instance?.initialize !== 'function') {
    throw new TypeError('Missing InitializableContract method: initialize');
  }
}
