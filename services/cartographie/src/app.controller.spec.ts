import { AppController } from './app.controller';

describe('AppController', () => {
  it('GET /health répond { status: "ok" }', () => {
    expect(new AppController().health()).toEqual({ status: 'ok' });
  });
});
