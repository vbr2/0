export const START_STOP_CONTRACT = 'StartStopContract';

export function assertStartStopContract(instance) {
  if (typeof instance?.start !== 'function' || typeof instance?.stop !== 'function') {
    throw new TypeError('Missing StartStopContract methods');
  }
}
