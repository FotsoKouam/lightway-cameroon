import { TestBed } from '@angular/core/testing';
import { PageProfilViewmodel } from './page-profil-viewmodel';

describe('PageProfilViewmodel', () => {
  let service: PageProfilViewmodel;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PageProfilViewmodel);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
