import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PuceIcone } from './puce-icone';

describe('PuceIcone', () => {
  let component: PuceIcone;
  let fixture: ComponentFixture<PuceIcone>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PuceIcone],
    }).compileComponents();

    fixture = TestBed.createComponent(PuceIcone);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
