import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfilView } from './profil-view';

describe('ProfilView', () => {
  let component: ProfilView;
  let fixture: ComponentFixture<ProfilView>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfilView],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilView);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
