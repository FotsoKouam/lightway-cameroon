import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PuceFiltre } from './puce-filtre';

describe('PuceFiltre', () => {
  let component: PuceFiltre;
  let fixture: ComponentFixture<PuceFiltre>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PuceFiltre],
    }).compileComponents();

    fixture = TestBed.createComponent(PuceFiltre);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
