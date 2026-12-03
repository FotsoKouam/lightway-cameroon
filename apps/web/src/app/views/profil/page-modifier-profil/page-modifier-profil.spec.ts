import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageModifierProfil } from './page-modifier-profil';

describe('PageModifierProfil', () => {
  let component: PageModifierProfil;
  let fixture: ComponentFixture<PageModifierProfil>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageModifierProfil],
    }).compileComponents();

    fixture = TestBed.createComponent(PageModifierProfil);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
