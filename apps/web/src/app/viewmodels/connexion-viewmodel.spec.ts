import { TestBed } from '@angular/core/testing';
import { ConnexionViewmodel } from './connexion-viewmodel';

describe('ConnexionViewmodel', () => {
  let service: ConnexionViewmodel;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConnexionViewmodel);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
