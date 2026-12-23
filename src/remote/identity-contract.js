export const IDENTITY_CONTRACT = 'IdentityContract';

export function assertIdentityContract(instance) {
  const required = ['getStableId', 'getClassName', 'getSystemId', 'listContracts'];
  for (const name of required) {
    if (typeof instance?.[name] !== 'function') {
      throw new TypeError(`Missing IdentityContract method: ${name}`);
    }
  }
}
