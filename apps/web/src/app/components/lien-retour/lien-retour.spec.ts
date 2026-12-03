import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LienRetour } from './lien-retour';

describe('LienRetour', () => {
  let component: LienRetour;
  let fixture: ComponentFixture<LienRetour>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LienRetour],
    }).compileComponents();

    fixture = TestBed.createComponent(LienRetour);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
