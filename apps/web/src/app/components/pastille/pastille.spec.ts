import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pastille } from './pastille';

describe('Pastille', () => {
  let component: Pastille;
  let fixture: ComponentFixture<Pastille>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Pastille],
    }).compileComponents();

    fixture = TestBed.createComponent(Pastille);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
