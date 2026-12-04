export const environment = {
  production: false,
  gatewayUrl: (window as Window & { env?: { GATEWAY_URL?: string } }).env?.GATEWAY_URL ?? 'http://localhost:3000',
};
