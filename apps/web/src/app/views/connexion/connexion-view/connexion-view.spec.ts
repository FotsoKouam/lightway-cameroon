import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConnexionView } from './connexion-view';

describe('ConnexionView', () => {
  let component: ConnexionView;
  let fixture: ComponentFixture<ConnexionView>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConnexionView],
    }).compileComponents();

    fixture = TestBed.createComponent(ConnexionView);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
