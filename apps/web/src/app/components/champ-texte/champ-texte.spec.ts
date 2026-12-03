import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChampTexte } from './champ-texte';

describe('ChampTexte', () => {
  let component: ChampTexte;
  let fixture: ComponentFixture<ChampTexte>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChampTexte],
    }).compileComponents();

    fixture = TestBed.createComponent(ChampTexte);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
