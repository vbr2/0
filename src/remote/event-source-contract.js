export const EVENT_SOURCE_CONTRACT = 'EventSourceContract';

export function assertEventSourceContract(instance) {
  if (typeof instance?.onEvent !== 'function') {
    throw new TypeError('Missing EventSourceContract method: onEvent');
  }
}
