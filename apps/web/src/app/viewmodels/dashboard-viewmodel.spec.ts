import { TestBed } from '@angular/core/testing';
import { DashboardViewmodel } from './dashboard-viewmodel';

describe('DashboardViewmodel', () => {
  let service: DashboardViewmodel;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DashboardViewmodel);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
