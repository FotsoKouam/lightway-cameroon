import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BarreForce } from './barre-force';

describe('BarreForce', () => {
  let component: BarreForce;
  let fixture: ComponentFixture<BarreForce>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BarreForce],
    }).compileComponents();

    fixture = TestBed.createComponent(BarreForce);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
