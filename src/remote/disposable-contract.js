export const DISPOSABLE_CONTRACT = 'DisposableContract';

export function assertDisposableContract(instance) {
  if (typeof instance?.dispose !== 'function') {
    throw new TypeError('Missing DisposableContract method: dispose');
  }
}
