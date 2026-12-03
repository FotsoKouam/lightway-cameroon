import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CarteInfos } from './carte-infos';

describe('CarteInfos', () => {
  let component: CarteInfos;
  let fixture: ComponentFixture<CarteInfos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CarteInfos],
    }).compileComponents();

    fixture = TestBed.createComponent(CarteInfos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
