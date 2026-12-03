import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CarteStatistique } from './carte-statistique';

describe('CarteStatistique', () => {
  let component: CarteStatistique;
  let fixture: ComponentFixture<CarteStatistique>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarteStatistique],
    }).compileComponents();

    fixture = TestBed.createComponent(CarteStatistique);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
