import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BasculeLangue } from './bascule-langue';

describe('BasculeLangue', () => {
  let component: BasculeLangue;
  let fixture: ComponentFixture<BasculeLangue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BasculeLangue],
    }).compileComponents();

    fixture = TestBed.createComponent(BasculeLangue);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
