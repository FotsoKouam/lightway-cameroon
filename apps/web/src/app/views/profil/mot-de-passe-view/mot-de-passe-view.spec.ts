import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MotDePasseView } from './mot-de-passe-view';

describe('MotDePasseView', () => {
  let component: MotDePasseView;
  let fixture: ComponentFixture<MotDePasseView>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MotDePasseView],
    }).compileComponents();

    fixture = TestBed.createComponent(MotDePasseView);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
