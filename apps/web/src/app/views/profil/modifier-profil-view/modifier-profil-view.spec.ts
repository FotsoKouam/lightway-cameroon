import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModifierProfilView } from './modifier-profil-view';

describe('ModifierProfilView', () => {
  let component: ModifierProfilView;
  let fixture: ComponentFixture<ModifierProfilView>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModifierProfilView],
    }).compileComponents();

    fixture = TestBed.createComponent(ModifierProfilView);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
